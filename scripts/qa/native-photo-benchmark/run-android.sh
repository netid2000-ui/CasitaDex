#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
[[ $(hostname) == FA-MAC-DEV-01* ]] || exit 2
source scripts/fa-mac-env.sh
serial=${1:?explicit emulator serial}
root=${2:?absolute external evidence directory}
first=${3:-1}
rounds=${4:-3}
[[ "$serial" == emulator-* && "$root" == /Volumes/FA-Development/Designs-by-FA/QA-Evidence/* ]] || exit 2
a(){ adb -s "$serial" "$@"; }
[[ $(a emu avd name | tr -d '\r' | head -1) == CDNativePhotoBenchmarkQA ]] || { echo 'Only new disposable AVD allowed'; exit 2; }
bid=com.designsbyfa.casitadex.platformqa
apk=/Volumes/FA-Development/Designs-by-FA/QA-Evidence/cd-home-option-c-20261128/final/app-release.apk
expected=fda8d0cd9653963d3990de2bcb7e4f68cbe974acc7f7f8878e01dbcb9cef19f6
[[ $(shasum -a 256 "$apk" | cut -d' ' -f1) == "$expected" ]] || exit 2
if ! a shell pm path "$bid" | grep -q '^package:'; then a install "$apk"; fi
a root
a wait-for-device
[[ $(a shell id -u | tr -d '\r') == 0 ]] || { echo 'Dedicated emulator does not support root test provisioning'; exit 2; }
installed=$(a shell pm path "$bid" | tr -d '\r' | sed -n 's/^package://p' | head -1)
[[ $(a shell sha256sum "$installed" | cut -d' ' -f1) == "$expected" ]] || exit 2
app=/data/user/0/$bid
owner=$(a shell stat -c '%u:%g' "$app" | tr -d '\r')
[[ "$owner" =~ ^[0-9]+:[0-9]+$ ]] || exit 2
sizes=${BENCH_SIZES:-"20 50 100"}
for n in $sizes; do [[ "$n" == 20 || "$n" == 50 || "$n" == 100 ]] || exit 2; done
for ((r=first;r<=rounds;r++)); do
 for n in $sizes; do
  fixture="$root/fixture-$n"; [[ -f "$fixture/manifest.json" ]] || node scripts/qa/native-photo-benchmark/fixture.mjs "$fixture" "$n"
  out="$root/maestro-android-$n-r$r"; mkdir "$out"
  a shell am force-stop "$bid"
  # Rename old disposable fixture data to a unique backup location; no production
  # packages or physical devices are selected. Preserve every previous stage.
  previous="$app/benchmark-previous-$n-r$r"
  a shell "mkdir '$previous'; mkdir -p '$app/files/SQLite' '$app/files/casitadex-media-v2'; for x in '$app/files/SQLite/casitadex-development-v1.db' '$app/files/SQLite/casitadex-development-v1.db-wal' '$app/files/SQLite/casitadex-development-v1.db-shm' '$app/files/casitadex-media-v2/media' '$app/cache/casitadex-thumbnails-v1'; do if [ -e \"\$x\" ]; then mv \"\$x\" '$previous/'; fi; done"
  a push "$fixture/casitadex-development-v1.db" "$app/files/SQLite/casitadex-development-v1.db" > "$out/push-db.txt"
  a push "$fixture/media" "$app/files/casitadex-media-v2/" > "$out/push-media.txt"
  a shell "chown -R '$owner' '$app/files/SQLite' '$app/files/casitadex-media-v2'; restorecon -R '$app/files'"
  a shell sha256sum "$app/files/SQLite/casitadex-development-v1.db" > "$out/installed-db-sha.txt"
  dbsha=$(python3 -c 'import sys,json;print(json.load(open(sys.argv[1]))["dbSha"])' "$fixture/manifest.json")
  grep -q "$dbsha" "$out/installed-db-sha.txt" || exit 2
  uptime > "$out/host-load-before.txt"
  result=0
  maestro --device "$serial" test --test-output-dir "$out" --format junit --output "$out/result.xml" -e COUNT="$n" scripts/qa/native-photo-benchmark/journey-android.yaml > "$out/test.txt" 2>&1 || result=$?
  echo "$result" > "$out/exit-code.txt"
  a shell am force-stop "$bid"
  mkdir "$out/readback"
  a pull "$app/files/SQLite" "$out/readback/" > "$out/pull-db.txt"
  a pull "$app/files/casitadex-media-v2/media" "$out/readback/" > "$out/pull-media.txt"
  node scripts/qa/native-photo-benchmark/audit.mjs "$out/readback/SQLite/casitadex-development-v1.db" "$out/readback/media" "$fixture/manifest.json" > "$out/audit.json" 2>"$out/audit-error.txt" || echo 'AUDIT FAILED' >> "$out/audit-error.txt"
  uptime > "$out/host-load-after.txt"
  cat "$out/test.txt"
 done
done
python3 scripts/qa/native-photo-benchmark/summarize.py "$root" > "$root/summary.tsv"
