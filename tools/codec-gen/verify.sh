#!/usr/bin/env sh
# Reproducible, non-mutating comparison against the reviewed hand codec.
set -eu
[ "$#" -eq 1 ] || { echo "Usage: tools/codec-gen/verify.sh SCRATCH_DIRECTORY" >&2; exit 2; }
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../.." && pwd)
ref=b98f1d419f0478c2fc0215cd8135eb11f4ea958c
prototype=a518d6998e3174254cb53d953262b026d9631f94
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Expected Blood 0.0.30" >&2; exit 1;; esac
case $("$wasmtime" --version) in "wasmtime 52.0.1"*) ;; *) echo "Expected Wasmtime 52.0.1" >&2; exit 1;; esac
python3 "$here/generate.py" --check
python3 "$here/test_codec_gen.py"
mkdir -p "$1"
work=$(mktemp -d "$1/wood-codec-gen.XXXXXX")
work=$(CDPATH= cd -- "$work" && pwd)
mkdir "$work/tmp"
export TMPDIR="$work/tmp"
# Only the caller-provided verified external cache is reused. No downloads.
git -C "$root" archive "$ref" > "$work/baseline.tar"
# Historical experiment inputs are pinned separately from the production generator.
git -C "$root" archive "$prototype" tools/codec-gen > "$work/prototype.tar"
tar -xf "$work/prototype.tar" -C "$work"
historical="$work/tools/codec-gen"
python3 "$historical/generate.py" "$historical/create_request.blood.in" "$historical/create_request.generated.blood" --check
for variant in base generated; do
  dir="$work/$variant"
  mkdir "$dir"
  tar -xf "$work/baseline.tar" -C "$dir"
  mkdir -p "$dir/examples/codec-gen-probe" "$dir/target"
  cp "$historical/probe/package.blood" "$historical/probe/probe.blood" "$historical/probe/probe_tests.blood" "$dir/examples/codec-gen-probe/"
done
cp "$historical/create_request.generated.blood" "$work/generated/pkg/api/openai/responses/create_request.blood"
cp "$historical/probe/generated_ergonomics_tests.blood.in" "$work/generated/examples/codec-gen-probe/generated_ergonomics_tests.blood"
timed() {
  python3 - "$@" <<'PYTIME'
import subprocess, sys, time
start = time.perf_counter()
result = subprocess.run(sys.argv[1:])
print(f"wall_seconds={time.perf_counter() - start:.2f}", flush=True)
sys.exit(result.returncode)
PYTIME
}
for variant in base generated; do
 (
  cd "$work/$variant"
  "$blood" --frozen test wood.examples.codec_gen_probe --engine native
  echo "=== $variant: native release build ==="
  timed "$blood" --frozen build wood.examples.codec_gen_probe.main --release -o target/codec-gen-probe
  target/codec-gen-probe
  echo "=== $variant: freestanding release build ==="
  timed "$blood" --frozen build wood.examples.codec_gen_probe.wood_codec_gen_smoke --release --emit cdylib --target wasm32-unknown-unknown -o target/codec-gen-probe.wasm
  [ "$("$wasmtime" run --invoke wood_codec_gen_smoke target/codec-gen-probe.wasm)" = 1 ]
  wc -c target/codec-gen-probe target/codec-gen-probe.wasm
  gzip -n -c target/codec-gen-probe.wasm | wc -c
  "$blood" --frozen test wood.api.openai.responses --engine native
 )
done
echo "Verified output and measurements retained in $work"
