#!/usr/bin/env sh
# Synthetic locked dependency proves Blood's native external visibility rule.
# The reserved .test URL is never fetched; frozen + offline are mandatory.
set -eu
: "${BLOOD_BIN:?Use the pinned Blood compiler}"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT HUP INT TERM
cd "$dir"
git init -q
cat > package.blood <<'MANIFEST'
Package { name: "external", caps: [], deps: [Dep { name: "common", source: .Git { url: "https://example.test/wood", rev: "1111111111111111111111111111111111111111", path: "internal/common" } }] }
MANIFEST
cat > package.lock <<'LOCK'
Lock { deps: [LockedDep { name: "common", url: "https://example.test/wood", rev: "1111111111111111111111111111111111111111", commit: "1111111111111111111111111111111111111111", hash: "blake3:7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069", path: "internal/common" }] }
LOCK
cat > external.blood <<'BLOOD'
namespace external
pub fn answer() -> u64 { common.answer() }
BLOOD
if BLOOD_TOOLCHAIN=local BLOOD_OFFLINE=1 "$BLOOD_BIN" --frozen check > diagnostic.log 2>&1; then
    echo "External internal/common dependency unexpectedly accepted" >&2
    exit 1
fi
if ! grep -F "internal package 'common' at 'internal/common' cannot be depended on from outside its repository" diagnostic.log >/dev/null; then
    cat diagnostic.log >&2
    exit 1
fi
echo "Native internal-package external refusal verified (offline)"
