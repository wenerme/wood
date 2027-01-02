#!/usr/bin/env sh
# Actual developer workflow: generate, then compile an isolated external
# application that depends only on the generated parser package.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd -P)
fixture="$root/tools/peg-standalone"
[ "$#" -ge 1 ] && [ "$#" -le 2 ] || { echo "usage: $0 EXTERNAL_SCRATCH [--reference]" >&2; exit 2; }
reference=${2:-}
[ -z "$reference" ] || [ "$reference" = --reference ] || { echo "expected --reference" >&2; exit 2; }
[ -d "$1" ] || { echo "create the external scratch directory first" >&2; exit 2; }
scratch=$(CDPATH= cd -- "$1" && pwd -P)
case "$scratch/" in "$root/"*) echo "scratch must be outside the Wood checkout" >&2; exit 2;; esac
version=$(sed -n 's/^[[:space:]]*toolchain: "\([0-9.]*\)"[[:space:]]*$/\1/p' "$root/workspace.blood")
[ -n "$version" ] || { echo "missing Wood compiler pin" >&2; exit 2; }
case "$(uname -s):$(uname -m)" in
    Linux:x86_64) host=linux-x86_64 ;;
    Linux:aarch64|Linux:arm64) host=linux-arm64 ;;
    Darwin:arm64) host=macos-arm64 ;;
    *) host=unsupported ;;
esac
local_blood="$root/.wood/toolchains/blood-$version-$host/blood"
if [ -n "${BLOOD_BIN:-}" ]; then blood=$BLOOD_BIN
elif [ -x "$local_blood" ]; then blood=$local_blood
else blood=blood; fi
blood=$(command -v "$blood") || { echo "pinned Blood executable not found" >&2; exit 2; }
case "$blood" in /*) ;; *) blood="$PWD/$blood";; esac
woody=${WOOD_WOODY_BINARY:-"$root/target/woody"}
case "$woody" in /*) ;; *) woody="$PWD/$woody";; esac
[ -x "$woody" ] || { echo "build Woody first (just build-woody)" >&2; exit 2; }
export BLOOD_TOOLCHAIN=local BLOOD_TOOLCHAIN_AUTO=0 BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood $version "*) ;; *) echo "Blood $version required" >&2; exit 2;; esac
work=$(mktemp -d "$scratch/wood-peg-standalone.XXXXXX")
mkdir "$work/parser" "$work/app" "$work/artifacts"
"$blood" --version >"$work/artifacts/compiler.version"
cp "$fixture/assignments.peggy" "$work/assignments.peggy"
cp "$fixture/app.blood.in" "$work/app/main.blood"
# Generation uses a real native Woody process, twice. No handwritten
# expected generated source is substituted.
"$woody" peg generate "$work/assignments.peggy" --capture --target blood --namespace-name standalone.assignments --start-rule document --start-rule entry >"$work/parser/generated.blood"
"$woody" peg generate "$fixture/assignments.peggy" --capture --target blood --namespace-name standalone.assignments --start-rule document --start-rule entry >"$work/artifacts/regenerated.blood"
cmp "$work/parser/generated.blood" "$work/artifacts/regenerated.blood"
cat >"$work/workspace.blood" <<BLOOD
Workspace {
    members: ["parser", "app"]
    toolchain: "$version"
}
BLOOD
cat >"$work/parser/package.blood" <<'BLOOD'
Package {
    name: "standalone.assignments"
    version: "0.1.0"
    src: "."
    caps: []
    test_caps: []
    deps: []
}
BLOOD
cat >"$work/app/package.blood" <<'BLOOD'
Package {
    name: "standalone.assignments.app"
    version: "0.1.0"
    src: "."
    entry: "standalone.assignments.app.main"
    caps: [.Stdio, .Env]
    test_caps: []
    deps: [Dep {name: "standalone.assignments", caps: []}]
}
BLOOD
(
    cd "$work"
    # No Wood source, generator package or JS runtime is installed here.
    export BLOOD_OFFLINE=1
    "$blood" pkg lock --offline >artifacts/lock.log
    cp package.lock artifacts/lock-before
    "$blood" --json pkg graph >artifacts/graph.json
    "$blood" pkg graph >artifacts/graph.txt
    "$blood" --json pkg info standalone.assignments >artifacts/parser-info.json
    "$blood" --json pkg info standalone.assignments.app >artifacts/app-info.json
    printf '%s\n' 'standalone.assignments (parser)' 'standalone.assignments.app (app): standalone.assignments' | LC_ALL=C sort >artifacts/expected-graph.txt
    LC_ALL=C sort artifacts/graph.txt >artifacts/actual-graph.txt
    cmp artifacts/expected-graph.txt artifacts/actual-graph.txt
    grep -Fq '"caps":[]' artifacts/parser-info.json
    grep -Fq '"allow_ffi":false' artifacts/parser-info.json
    "$blood" --frozen check --all-errors >artifacts/check.log
    "$blood" --frozen lint >artifacts/lint.log
    "$blood" --frozen build standalone.assignments.app.main --release --offline -o "$work/artifacts/assignments" >artifacts/build.log
    cmp package.lock artifacts/lock-before
    # Runtime stdin and separate syntax/resource diagnostic channels.
    printf '%s' 'name="hello world";count=42' | env PATH=/nonexistent artifacts/assignments >artifacts/accept.out 2>artifacts/accept.err
    test ! -s artifacts/accept.err
    test "$(cat artifacts/accept.out)" = '[{"key":"name","value":"hello world"},{"key":"count","value":"42"}]'
    status=0
    printf '%s' 'name=' | env PATH=/nonexistent artifacts/assignments >artifacts/reject.out 2>artifacts/reject.err || status=$?
    test "$status" = 2
    test ! -s artifacts/reject.out
    test "$(cat artifacts/reject.err)" = '{"kind":"syntax-rejected"}'
    status=0
    printf '%s' 'name=x' | env PATH=/nonexistent artifacts/assignments document 0 >artifacts/limit.out 2>artifacts/limit.err || status=$?
    test "$status" = 3
    test ! -s artifacts/limit.out
    test "$(cat artifacts/limit.err)" = '{"kind":"step-limit"}'
)
if [ "$reference" = --reference ]; then
    node "$fixture/oracle.cjs" "$work" >"$work/artifacts/reference.json"
fi
echo "standalone PEG workflow verified; artifacts retained at $work"
