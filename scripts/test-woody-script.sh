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
        let value=std.json.Value.parse("{\"age\":{\"$gte\":18}}")?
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
cmp package.lock "$work/lock-before"
echo 'Woody offline script host passed'
