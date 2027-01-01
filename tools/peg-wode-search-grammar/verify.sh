#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-peg-wode-search-grammar.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen build wood.examples.peg_wode_search_grammar_probe.main -o "$work/capture-gen"
{ cat tools/peg-wode-search-grammar/capture.peggy; printf "\0"; cat tools/peg-wode-search-grammar/bindings.json; } | "$work/capture-gen" > "$work/generated.blood"
cmp "$work/generated.blood" examples/peg-wode-search-grammar-generated/generated.blood
"$blood" --frozen test wood.peg --engine native
"$blood" --frozen test wood.examples.peg_wode_search_grammar_generated --engine native
"$blood" --frozen build wood.examples.peg_wode_search_grammar_generated.main --release -o "$work/capture"
"$work/capture"
"$blood" --frozen build wood.examples.peg_wode_search_grammar_generated.wood_peg_wode_search_grammar_smoke --release --emit cdylib --target wasm32-unknown-unknown -o "$work/capture.wasm"
[ "$("$wasmtime" run --invoke wood_peg_wode_search_grammar_smoke "$work/capture.wasm")" = 1 ]
echo "Wode Search complete rule grammar parser verified; artifacts retained at $work"
