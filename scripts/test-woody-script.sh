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
cmp package.lock "$work/lock-before"
echo 'Woody offline script host passed'
