#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-wode-number-format.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen test wood.examples.peg_wode_number_format --engine native
"$blood" --frozen build wood.examples.peg_wode_number_format.main --release -o "$work/native"
"$work/native"
"$blood" --frozen build wood.examples.peg_wode_number_format.wood_peg_wode_number_format_mismatches --release --emit cdylib --target wasm32-unknown-unknown -o "$work/probe.wasm"
[ "$("$wasmtime" run --invoke wood_peg_wode_number_format_mismatches "$work/probe.wasm")" = 0 ]
echo "Exact finite Number.spelling verified; artifacts retained at $work"
