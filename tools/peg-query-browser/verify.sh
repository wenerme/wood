#!/usr/bin/env sh
# Build and exercise the actual freestanding guest. Browser is opt-in and
# requires an already-authorized hosted/installed Chromium environment.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-peg-query.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen build wood.examples.peg_query_browser.run --release --emit cdylib --target wasm32-unknown-unknown -o "$work/peg-query.wasm"
export PEG_QUERY_WASM="$work/peg-query.wasm"
export PEG_QUERY_CORPUS=${PEG_QUERY_CORPUS:-"$root/tools/peg-broader-bench/class-corpus.json"}
[ -f "$PEG_QUERY_CORPUS" ] || { echo "Set PEG_QUERY_CORPUS to the verified class oracle corpus" >&2; exit 1; }
node --test examples/peg-query-browser/host.test.mjs
if [ -n "${BUN_BIN:-}" ]; then "$BUN_BIN" test examples/peg-query-browser/host.test.mjs; fi
if [ "${PEG_QUERY_HOSTED_BROWSER:-0}" = 1 ]; then node --test examples/peg-query-browser/browser.test.mjs; fi
echo "PEG query verified; artifacts retained at $work"
