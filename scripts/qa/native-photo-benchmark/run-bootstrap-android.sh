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
apk="$root/app-release.apk"
expected=ffc9f899d059abc650f2775958c11aa385bb0a0e59d8f77daa5f1b1fd089654b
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
  out="$root/bootstrap-android-$n-r$r"; mkdir "$out"
  if [[ $(sysctl -n kern.memorystatus_vm_pressure_level) != 1 ]]; then echo "Host memory pressure" > "$out/blocked.txt"; exit 3; fi
  a shell am force-stop "$bid"
  # Rename old disposable fixture data to a unique backup location; no production
  # packages or physical devices are selected. Preserve every previous stage.
  previous="$app/bootstrap-previous-$n-r$r-$(date +%s)"
  a shell "mkdir '$previous'; mkdir -p '$app/files/SQLite' '$app/files/casitadex-media-v2'; for x in '$app/files/SQLite/casitadex-development-v1.db' '$app/files/SQLite/casitadex-development-v1.db-wal' '$app/files/SQLite/casitadex-development-v1.db-shm' '$app/files/casitadex-media-v2/media' '$app/cache/casitadex-thumbnails-v1'; do if [ -e \"\$x\" ]; then mv \"\$x\" '$previous/'; fi; done"
  a push "$fixture/casitadex-development-v1.db" "$app/files/SQLite/casitadex-development-v1.db" > "$out/push-db.txt"
  a push "$fixture/media" "$app/files/casitadex-media-v2/" > "$out/push-media.txt"
  a shell "chown -R '$owner' '$app/files/SQLite' '$app/files/casitadex-media-v2'; restorecon -R '$app/files'"
  a shell sha256sum "$app/files/SQLite/casitadex-development-v1.db" > "$out/installed-db-sha.txt"
  dbsha=$(python3 -c 'import sys,json;print(json.load(open(sys.argv[1]))["dbSha"])' "$fixture/manifest.json")
  grep -q "$dbsha" "$out/installed-db-sha.txt" || exit 2
  a exec-out head -c 20 "$app/files/SQLite/casitadex-development-v1.db" | python3 -c 'import sys; print(sys.stdin.buffer.read()[18:20].hex())' > "$out/db-header-before.txt"
  uptime > "$out/host-load-before.txt"
  result=0
  maestro --device "$serial" test --test-output-dir "$out" --format junit --output "$out/result.xml" -e COUNT="$n" scripts/qa/native-photo-benchmark/retry-probe.yaml > "$out/test.txt" 2>&1 || result=$?
  echo "$result" > "$out/exit-code.txt"
  a logcat -d -v threadtime -s ReactNativeJS:V > "$out/targeted-logcat.txt"
  a shell am force-stop "$bid"
  mkdir "$out/readback"
  a pull "$app/files/SQLite" "$out/readback/" > "$out/pull-db.txt"
  a pull "$app/files/casitadex-media-v2/media" "$out/readback/" > "$out/pull-media.txt"
  node scripts/qa/native-photo-benchmark/audit.mjs "$out/readback/SQLite/casitadex-development-v1.db" "$out/readback/media" "$fixture/manifest.json" > "$out/audit.json" 2>"$out/audit-error.txt" || echo 'AUDIT FAILED' >> "$out/audit-error.txt"
  python3 -c 'import sys;print(open(sys.argv[1],"rb").read(20)[18:20].hex())' "$out/readback/SQLite/casitadex-development-v1.db" > "$out/db-header-after.txt"
  uptime > "$out/host-load-after.txt"
  cat "$out/test.txt"
 done
done
echo "Inspect exact individual native results and audits; no aggregate release claim."
