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
# Blood rejects workspace members outside the checkout. Stage the actual
# local package sources, not published approximations or duplicated DTOs.
stage=$(mktemp -d "${TMPDIR:-/tmp}/wood-tls-service.XXXXXX")
trap 'rm -rf "$stage"' EXIT HUP INT TERM
mkdir -p "$stage/pkg/api"
for package in json jsonschema req service; do cp -R "$root/pkg/$package" "$stage/pkg/"; done
cp -R "$root/pkg/api/wire" "$stage/pkg/api/"
cp -R "$fixture/service" "$stage/fixture"
cp "$fixture/package.lock" "$stage/package.lock"
cat >"$stage/workspace.blood" <<'WORKSPACE'
Workspace {
    members: ["fixture", "pkg/json", "pkg/jsonschema", "pkg/req", "pkg/req/http", "pkg/service", "pkg/service/remote", "pkg/api/wire"]
    toolchain: "0.0.30"
    grants: [
        Grant { via: ["http", "schedule"], source: .Blood, caps: [.Clock] }
        Grant { via: ["http", "tls.io"], source: .Blood, caps: [.Fs, .Net] }
    ]
}
WORKSPACE
cd "$stage"
# Mark the isolated source boundary (the temporary parent can be a checkout).
git init -q
"$blood_bin" pkg fetch
cmp package.lock "$fixture/package.lock"
"$blood_bin" --frozen check --all-errors
"$blood_bin" --frozen lint
"$blood_bin" --frozen build wood.tools.tls_service_fixture.main -o tls-service-fixture
python3 "$fixture/test-service.py" "$stage/tls-service-fixture"
cmp package.lock "$fixture/package.lock"
