#!/usr/bin/env sh
set -eu
fixture=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$fixture/../.." && pwd)
case "$(uname -s):$(uname -m)" in
 Linux:x86_64) host=linux-x86_64 ;;
 Linux:aarch64|Linux:arm64) host=linux-arm64 ;;
 Darwin:arm64) host=macos-arm64 ;;
 *) echo "Unsupported Blood host: $(uname -sm)" >&2; exit 2 ;;
esac
pin=0.0.30
blood_bin=${BLOOD_BIN:-"$root/.wood/toolchains/blood-$pin-$host/blood"}
if [ ! -x "$blood_bin" ]; then blood_bin=$(command -v blood || true); fi
[ -n "$blood_bin" ] || { echo "Run the Wood bootstrap first" >&2; exit 2; }
export BLOOD_TOOLCHAIN=local
case "$("$blood_bin" --version)" in "blood $pin "*) ;; *) echo "Expected Blood $pin" >&2; exit 2 ;; esac
command -v openssl >/dev/null
command -v python3 >/dev/null
# The fixture is intentionally outside Wood's default workspace. It needs
# a pinned native FFI archive and is never a prerequisite for WASM builds.
cd "$fixture"
mkdir -p target
before=$(mktemp)
trap 'rm -f "$before"' EXIT HUP INT TERM
cp package.lock "$before"
"$blood_bin" pkg fetch
cmp package.lock "$before"
"$blood_bin" --frozen check --all-errors
"$blood_bin" --frozen lint
"$blood_bin" --frozen build wood.tools.tls_fixture.main -o target/tls-fixture
python3 test-loopback.py target/tls-fixture
cmp package.lock "$before"
