#!/usr/bin/env sh
# Verify checked-in generated source and independently compiled recognition.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-peg-gen.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen build wood.examples.peg_generator_probe.main -o "$work/peg-gen"
"$work/peg-gen" < tools/peg-generator/action-free.peggy > "$work/generated.blood"
cmp "$work/generated.blood" examples/peg-generated/generated.blood
"$blood" --frozen build wood.examples.peg_generator_probe.default_only.main -o "$work/peg-gen-default"
"$work/peg-gen-default" < tools/peg-generator/default-only.peggy > "$work/default_only.blood"
cmp "$work/default_only.blood" examples/peg-generated/default_only.blood
"$blood" --frozen test wood.peg --engine native
"$blood" --frozen test wood.examples.peg_generated --engine native
"$blood" --frozen build wood.examples.peg_generated.main --release -o "$work/recognizer"
"$work/recognizer"
"$blood" --frozen build wood.examples.peg_generated.wood_peg_generated_smoke --release --emit cdylib --target wasm32-unknown-unknown -o "$work/recognizer.wasm"
[ "$("$wasmtime" run --invoke wood_peg_generated_smoke "$work/recognizer.wasm")" = 1 ]
echo "recognizer verified; artifacts retained at $work"
