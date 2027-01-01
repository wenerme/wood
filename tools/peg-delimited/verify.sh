#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-peg-delimited.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen build wood.examples.peg_delimited_probe.main -o "$work/capture-gen"
"$work/capture-gen" < tools/peg-delimited/capture.peggy > "$work/generated.blood"
cmp "$work/generated.blood" examples/peg-delimited-generated/generated.blood
"$blood" --frozen test wood.peg --engine native
"$blood" --frozen test wood.examples.peg_delimited_generated --engine native
"$blood" --frozen build wood.examples.peg_delimited_generated.main --release -o "$work/capture"
"$work/capture"
"$blood" --frozen build wood.examples.peg_delimited_generated.wood_peg_delimited_smoke --release --emit cdylib --target wasm32-unknown-unknown -o "$work/capture.wasm"
[ "$("$wasmtime" run --invoke wood_peg_delimited_smoke "$work/capture.wasm")" = 1 ]
echo "capture parser verified; artifacts retained at $work"
