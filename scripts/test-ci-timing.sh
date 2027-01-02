#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' 0 HUP INT TERM
# Do not call ci_phase in an if-condition in production: shell errexit is disabled inside
# the condition. Test a fresh process to exercise the real failure path.
sh -ec '. "$1/ci-timing.sh"; ci_phase good printf "%s\n" exact; printf "%s\n" after' sh "$root" >"$tmp/out" 2>"$tmp/err"
[ "$(cat "$tmp/out")" = "$(printf 'exact\nafter')" ]
grep -Eq '^WOOD_CI_PHASE name=good elapsed_s=[0-9]+ status=0$' "$tmp/err"
set +e
sh -ec '. "$1/ci-timing.sh"; phase_fn() { printf "started\n"; false; printf "unexpected\n"; }; ci_phase bad phase_fn; printf "unexpected after\n"' sh "$root" >"$tmp/out" 2>"$tmp/err"
status=$?
set -e
[ "$status" -eq 1 ]
[ "$(cat "$tmp/out")" = started ]
grep -Eq '^WOOD_CI_PHASE name=bad elapsed_s=[0-9]+ status=1$' "$tmp/err"
printf '%s\n' 'CI timing helper: stdout preserved; failing phase status and errexit preserved'
