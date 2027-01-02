#!/bin/sh
# Native host test for the trusted-local script composition boundary.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$root"
: "${WOOD_WOODY_BINARY:=target/woody}"
: "${BLOOD_BIN:?Set BLOOD_BIN to the pinned Blood compiler}"
: "${BLOOD_CACHE_DIR:?Set BLOOD_CACHE_DIR outside the checkout}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM
cat >"$work/script.blood" <<'BLOOD'
namespace wood.script
pub fn main()->u8 needs {std.sys.Stdio,std.sys.Env} fails {std.sys.IoError,std.Malformed,wood.peg.ParseError} {
    let args=std.os.args()
    if args.len()!=1u64 {return 64u8}
    let text=std.sys.Stdio.read_all_bytes(4096u64)?.to_str()?
    let grammar=wood.peg.parse(text)?
    std.sys.Stdio.write_out("${args[0]}:${grammar.rules.len()}\n")?
    if args[0]=="fail" {return 7u8}
    0u8
}
BLOOD
cp package.lock "$work/lock-before"
cp workspace.blood "$work/workspace-before"
cp pkg/lang/miniquery/package.blood "$work/miniquery-manifest-before"
printf "Start = 'x'\n" | "$WOOD_WOODY_BINARY" run --dep wood.peg "$work/script.blood" -- "hello world" >"$work/out" 2>"$work/err"
test "$(cat "$work/out")" = "hello world:1"
test ! -s "$work/err"
code=0
printf "Start = 'x'\n" | "$WOOD_WOODY_BINARY" run --dep wood.peg "$work/script.blood" -- fail >"$work/out" 2>"$work/err" || code=$?
test "$code" = 7
test "$(cat "$work/out")" = "fail:1"
test ! -s "$work/err"
if printf "Start = 'x'\n" | "$WOOD_WOODY_BINARY" run "$work/script.blood" -- ignored >"$work/out" 2>"$work/err"; then
  echo 'Script unexpectedly accessed an undeclared package' >&2; exit 1
fi
test ! -s "$work/out"
cat >"$work/fs.blood" <<'BLOOD'
namespace wood.script
pub fn main()->u8 needs {std.sys.Fs} fails {std.sys.IoError} {
    std.sys.Fs.make_dir_all("unexpected_directory")?
    0u8
}
BLOOD
if "$WOOD_WOODY_BINARY" run "$work/fs.blood" >"$work/out" 2>"$work/err"; then
  echo 'Script unexpectedly acquired filesystem capability' >&2; exit 1
fi
test ! -s "$work/out"
# Real workspace graph resolves multiple unrelated explicit public packages
# and both manifest dependency closures without modifying checkout manifests.
cat >"$work/multi.blood" <<'BLOOD'
namespace wood.script
pub fn main()->u8 needs {std.sys.Stdio} fails {std.sys.IoError} {
    let openai=wood.api.openai.chat.Request.new("offline-openai",[])
    let anthropic=wood.api.anthropic.messages.Request.new("offline-anthropic",16u64,[])
    let passed=try {
        let _=wood.lang.miniquery.parse_ast("age>=18")?
        let value=std.json.Value.parse(r#"{"age":{"$gte":18}}"#)?
        let _=wood.query.doc.lower(value)?
        true
    } catch {_=>false}
    if !passed{return 3u8}
    std.sys.Stdio.write_out("${openai.model}:${anthropic.model}\n")?
    0u8
}
BLOOD
"$WOOD_WOODY_BINARY" run --dep wood.api.openai --dep wood.api.anthropic --dep wood.lang.miniquery --dep wood.query.doc "$work/multi.blood" >"$work/out" 2>"$work/err"
test "$(cat "$work/out")" = "offline-openai:offline-anthropic"
test ! -s "$work/err"
# A nested package is not included merely because its parent was selected.
# Its own explicit dependency stages both nested and parent roots separately.
cat >"$work/nested.blood" <<'BLOOD'
namespace wood.script
pub fn main()->u8 { let _=wood.api.openai.operations.chat_operation(false); 0u8 }
BLOOD
if "$WOOD_WOODY_BINARY" run --dep wood.api.openai "$work/nested.blood" >"$work/out" 2>"$work/err"; then
  echo 'Nested package unexpectedly included by parent only' >&2; exit 1
fi
"$WOOD_WOODY_BINARY" run --dep wood.api.openai.operations "$work/nested.blood" >"$work/out" 2>"$work/err"
test ! -s "$work/out"
test ! -s "$work/err"
# Explicit transitive placement must not become an implicit direct grant.
cat >"$work/transitive.blood" <<'BLOOD'
namespace wood.script
pub fn main()->u8 { let _=wood.json.parse("{}") catch {_=>return 3u8}; 0u8 }
BLOOD
if "$WOOD_WOODY_BINARY" run --dep wood.api.openai "$work/transitive.blood" >"$work/out" 2>"$work/err"; then
  echo 'Script unexpectedly accessed a transitive undeclared package' >&2; exit 1
fi
test ! -s "$work/out"
for dep in common wood.req.http wood.examples.sqlite_scalar wood.missing; do
  code=0
  "$WOOD_WOODY_BINARY" run --dep "$dep" "$work/fs.blood" >"$work/out" 2>"$work/err" || code=$?
  test "$code" = 2
  test ! -s "$work/out"
  grep -q 'unsupported local dependency' "$work/err"
done
code=0
"$WOOD_WOODY_BINARY" run --dep wood.peg --dep wood.peg "$work/fs.blood" >"$work/out" 2>"$work/err" || code=$?
test "$code" = 2
! test -s "$work/out"
grep -q 'duplicate dependency' "$work/err"
"$WOOD_WOODY_BINARY" workspace list >"$work/out" 2>"$work/err"
grep -q '"command":"graph"' "$work/out"
grep -q '"name":"wood.api.openai"' "$work/out"
test ! -s "$work/err"
"$WOOD_WOODY_BINARY" workspace inspect wood.lang.miniquery >"$work/out" 2>"$work/err"
grep -q '"command":"info"' "$work/out"
grep -q '"test_deps":' "$work/out"
test ! -s "$work/err"
# Selection is advisory: real native graph results are machine-readable, and
# deleted paths require no filesystem existence. Full workspace gates remain.
"$WOOD_WOODY_BINARY" workspace affected --path pkg/api/openai/operations/deleted-old.blood >"$work/out" 2>"$work/err"
grep -q '"mode":"packages"' "$work/out"
grep -Fq '"direct":["wood.api.openai.operations"]' "$work/out"
test ! -s "$work/err"
"$WOOD_WOODY_BINARY" workspace affected --path pkg/api/openai/old.blood --path pkg/api/anthropic/new.blood >"$work/out" 2>"$work/err"
grep -q '"mode":"packages"' "$work/out"
grep -Fq '"direct":["wood.api.anthropic","wood.api.openai"]' "$work/out"
test ! -s "$work/err"
"$WOOD_WOODY_BINARY" workspace affected --path package.lock >"$work/out" 2>"$work/err"
grep -q '"mode":"all"' "$work/out"
grep -Fq '"global_paths":["package.lock"]' "$work/out"
test ! -s "$work/err"
code=0
"$WOOD_WOODY_BINARY" workspace affected --path pkg/api/../query/a.blood >"$work/out" 2>"$work/err" || code=$?
test "$code" = 2
test ! -s "$work/out"
# Advisory selection never replaces the full native/CI policy.
"$WOOD_WOODY_BINARY" verify plan --path pkg/api/openai/operations/deleted-old.blood >"$work/out" 2>"$work/err"
grep -Fq '"native_scope":"all"' "$work/out"
grep -Fq '"default_ci":"just ci"' "$work/out"
grep -Fq '"wasm_scope":"packages"' "$work/out"
grep -Fq '"artifact":"typed-openai-operations"' "$work/out"
test ! -s "$work/err"
"$WOOD_WOODY_BINARY" verify plan --path package.lock >"$work/out" 2>"$work/err"
grep -Fq '"wasm_scope":"all"' "$work/out"
grep -Fq '"wasm_reason":"global-paths"' "$work/out"
grep -Fq '"artifact":"woctl-browser"' "$work/out"
test ! -s "$work/err"
code=0
"$WOOD_WOODY_BINARY" verify plan --path ../invalid.blood >"$work/out" 2>"$work/err" || code=$?
test "$code" = 2
test ! -s "$work/out"
# No cache directory is created inside the original checkout.
cache_inside="$root/.woody-script-cache-must-not-exist"
test ! -e "$cache_inside"
code=0
"$WOOD_WOODY_BINARY" run --cache-dir "$cache_inside" "$work/nested.blood" >"$work/out" 2>"$work/err" || code=$?
test "$code" = 2
test ! -e "$cache_inside"
# Canonicalize cache paths before creation, including symlinked ancestors.
ln -s "$root" "$work/cache-alias"
code=0
"$WOOD_WOODY_BINARY" run --cache-dir "$work/cache-alias/.woody-script-cache-must-not-exist" "$work/nested.blood" >"$work/out" 2>"$work/err" || code=$?
test "$code" = 2
test ! -e "$cache_inside"
code=0
env -u BLOOD_CACHE_DIR -u XDG_CACHE_HOME -u HOME "$WOOD_WOODY_BINARY" run "$work/nested.blood" >"$work/out" 2>"$work/err" || code=$?
test "$code" = 2
# Explicitly exercise PATH compiler discovery and default external XDG cache.
cat >"$work/minimal.blood" <<'BLOOD'
namespace wood.script
pub fn main()->u8 { 0u8 }
BLOOD
env -u BLOOD_BIN -u BLOOD_CACHE_DIR XDG_CACHE_HOME="$BLOOD_CACHE_DIR/woody-script-discovery-test" PATH="$(dirname -- "$BLOOD_BIN"):$PATH" "$WOOD_WOODY_BINARY" run "$work/minimal.blood" >"$work/out" 2>"$work/err"
test ! -s "$work/out"
test ! -s "$work/err"
test -d "$BLOOD_CACHE_DIR/woody-script-discovery-test/wood/woody-script/packages"
cmp package.lock "$work/lock-before"
cmp workspace.blood "$work/workspace-before"
cmp pkg/lang/miniquery/package.blood "$work/miniquery-manifest-before"
echo 'Woody offline script host passed'
