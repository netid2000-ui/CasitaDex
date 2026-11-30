#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
[[ $(hostname) == FA-MAC-DEV-01* ]] || { echo 'Mac mini only'; exit 2; }
source scripts/fa-mac-env.sh
uid=${1:?dedicated benchmark simulator UDID}
root=${2:?absolute external evidence folder}
first=${3:-1}
rounds=${4:-3}
[[ "$root" == /Volumes/FA-Development/Designs-by-FA/QA-Evidence/* ]] || exit 2
bid=com.designsbyfa.casitadex.platformqa
sizes=${BENCH_SIZES:-"20 50 100"}
for n in $sizes; do [[ "$n" == 20 || "$n" == 50 || "$n" == 100 ]] || exit 2; done
for ((r=first;r<=rounds;r++)); do
 for n in $sizes; do
  [[ -f "$root/fixture-$n/manifest.json" ]] || node scripts/qa/native-photo-benchmark/fixture.mjs "$root/fixture-$n" "$n"
  out="$root/maestro-ios-$n-r$r"; mkdir "$out"
  uptime > "$out/host-load-before.txt"
  node scripts/qa/native-photo-benchmark/seed-ios-qa17.mjs "$uid" "$root" "$n" 1 > "$out/seed.txt"
  result=0
  maestro --device "$uid" test --test-output-dir "$out" --format junit --output "$out/result.xml" -e COUNT="$n" scripts/qa/native-photo-benchmark/journey.yaml > "$out/test.txt" 2>&1 || result=$?
  echo "$result" > "$out/exit-code.txt"
  data=$(xcrun simctl get_app_container "$uid" "$bid" data)
  xcrun simctl terminate "$uid" "$bid" || true
  node scripts/qa/native-photo-benchmark/audit.mjs "$data/Documents/SQLite/casitadex-development-v1.db" "$data/Documents/casitadex-media-v2/media" "$root/fixture-$n/manifest.json" > "$out/audit.json" 2>"$out/audit-error.txt" || echo 'AUDIT FAILED' >> "$out/audit-error.txt"
  uptime > "$out/host-load-after.txt"
  cat "$out/test.txt"
 done
done
python3 scripts/qa/native-photo-benchmark/summarize.py "$root" > "$root/summary.tsv"
