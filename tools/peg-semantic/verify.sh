#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-peg-semantic.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen build wood.examples.peg_semantic_probe.main -o "$work/capture-gen"
"$work/capture-gen" < tools/peg-semantic/capture.peggy > "$work/generated.blood"
cmp "$work/generated.blood" examples/peg-semantic-generated/generated.blood
"$blood" --frozen test wood.peg --engine native
"$blood" --frozen test wood.examples.peg_semantic_generated --engine native
"$blood" --frozen build wood.examples.peg_semantic_generated.main --release -o "$work/capture"
"$work/capture"
"$blood" --frozen build wood.examples.peg_semantic_generated.wood_peg_semantic_smoke --release --emit cdylib --target wasm32-unknown-unknown -o "$work/capture.wasm"
[ "$("$wasmtime" run --invoke wood_peg_semantic_smoke "$work/capture.wasm")" = 1 ]
echo "semantic parser verified; artifacts retained at $work"
