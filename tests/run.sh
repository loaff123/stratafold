#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export CAPTURE=${CAPTURE:-preview}
mkdir -p "$CAPTURE"
node cli.mjs
node cli.mjs --json > "$CAPTURE/berkeley.json"
node cli.mjs --verify "$CAPTURE/berkeley.json"
node tests/check.mjs "$CAPTURE/performance.json"
node tests/compare.mjs "$CAPTURE/timing.json" > "$CAPTURE/results.json"
cmp results.json "$CAPTURE/results.json"
echo "Greedy comparison reproduced."
if [ "${FULL:-0}" = 1 ];then
  "${PYTHON:-python3}" -B tests/reference.py > "$CAPTURE/reference.json"
  cat "$CAPTURE/reference.json"
  cmp reference.json "$CAPTURE/reference.json"
fi
if [ "${BROWSER_TESTS:-0}" = 1 ];then node tests/browser.cjs; fi
