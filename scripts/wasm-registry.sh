# POSIX sh functions sourced by scripts/wood. No eval, runtime packages,
# or compiler discovery here; the caller provides blood() and wasm_bin.
wasm_registry="$root/scripts/wasm-targets.txt"

# Validate the entire declarative inventory before any selected action.
# Reject malformed rows even if a selector would otherwise skip them.
wasm_registry_validate() (
 LC_ALL=C awk -F '|' '
 function bad(message) {
   printf "%s:%d: %s\n", FILENAME, FNR, message > "/dev/stderr"
   failed=1
 }
 /^#/ || /^$/ { next }
 {
   if (NF != 6 || $0 ~ /[^ -~]/) { bad("expected six printable fields"); next }
   if ($1 !~ /^[a-z][a-z0-9-]*$/ || $2 !~ /^[a-z][a-z0-9-]*$/) {
     bad("invalid group or artifact"); next
   }
   if (seen[$2]++) { bad("duplicate artifact: " $2); next }
   if ($3 !~ /^wood\.examples\.[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)+$/) {
     bad("invalid Blood entrypoint"); next
   }
   if ($4 != "freestanding" && $4 != "wasi") { bad("invalid target mode"); next }
   if ($5 != "-" && $5 !~ /^[a-zA-Z_][a-zA-Z0-9_]*$/) {
     bad("invalid Wasmtime export"); next
   }
   if ($4 == "wasi" && $5 != "-") { bad("WASI main must not specify an export"); next }
   if ($6 == "-") {
     if ($1 != "browser" || $4 != "freestanding" || $5 != "-") {
       bad("host-only rows require browser/freestanding and no export")
     }
   } else {
     if ($4 == "freestanding" && $5 == "-") { bad("missing Wasmtime export"); next }
     n=split($6, cases, ";")
     for (i=1; i<=n; i++) {
       if (cases[i] !~ /^(-|[0-9]+):[a-zA-Z0-9 ._-]+$/) {
         bad("invalid argument:expected assertion"); break
       }
       if ($4 == "wasi" && cases[i] !~ /^-:/) { bad("WASI arguments not supported"); break }
       split(cases[i], assertion, ":")
       if (seen_argument[$2 SUBSEP assertion[1]]++) { bad("duplicate assertion argument"); break }
     }
   }
   rows++
 }
 END {
   if (!rows) { printf "%s: empty WASM registry\n", FILENAME > "/dev/stderr"; failed=1 }
   if (failed) exit 1
 }
 ' "$wasm_registry"
)

# Emit rows in registry order. One optional selector deliberately avoids
# ambiguous combinations of group and artifact selection.
wasm_registry_select() (
 wasm_registry_validate || exit $?
 case "$#" in
  0) selector=all; value="" ;;
  2)
   case "$1" in
    --group) selector=group ;;
    --artifact) selector=artifact ;;
    *) echo "Expected --group or --artifact, got $1" >&2; exit 2 ;;
   esac
   value=$2
   case "$value" in ""|*[!a-z0-9-]*) echo "Invalid WASM selector: $value" >&2; exit 2 ;; esac
   ;;
  *) echo "Usage: [--group GROUP | --artifact ARTIFACT]" >&2; exit 2 ;;
 esac
 LC_ALL=C awk -F '|' -v selector="$selector" -v value="$value" '
 /^#/ || /^$/ { next }
 selector=="all" || (selector=="group" && $1==value) || (selector=="artifact" && $2==value) {
   print; matched=1
 }
 END { if (!matched) { printf "No WASM %s matches: %s\n", selector, value > "/dev/stderr"; exit 2 } }
 ' "$wasm_registry"
)

wasm_build() (
 rows=$(wasm_registry_select "$@") || exit $?
 mkdir -p target
 while IFS='|' read -r group artifact entrypoint mode export checks; do
  output="target/$artifact.wasm"
  # Do not let a successful-but-empty compiler invocation or stale
  # artifact turn into a misleading successful verification.
  rm -f "$output"
  case "$mode" in
   freestanding) blood build "$entrypoint" -o "$output" --emit cdylib --target wasm32-unknown-unknown || exit $? ;;
   wasi) blood build "$entrypoint" -o "$output" --target wasm32-wasip1 || exit $? ;;
  esac
  [ -s "$output" ] || { echo "WASM $artifact: build produced no artifact" >&2; exit 1; }
 done <<EOF
$rows
EOF
)

wasm_assert_selected() (
 rows=$(wasm_registry_select "$@") || exit $?
 check_wasm_host
 assertions=0
 while IFS='|' read -r group artifact entrypoint mode export checks; do
  output="target/$artifact.wasm"
  [ -s "$output" ] || { echo "WASM $artifact: missing artifact" >&2; exit 1; }
  if [ "$checks" = "-" ]; then
   echo "WASM $artifact: host-only build; browser host verification is separate"
   continue
  fi
  remaining=$checks
  while [ -n "$remaining" ]; do
   case "$remaining" in
    *';'*) pair=${remaining%%;*}; remaining=${remaining#*;} ;;
    *) pair=$remaining; remaining="" ;;
   esac
   argument=${pair%%:*}
   expected=${pair#*:}
   set -- run
   if [ "$export" != "-" ]; then set -- "$@" --invoke "$export"; fi
   set -- "$@" "$output"
   if [ "$argument" != "-" ]; then set -- "$@" "$argument"; fi
   if got=$("$wasm_bin" "$@"); then
    [ "$got" = "$expected" ] || {
     printf '%s\n' "WASM $artifact ($export, argument $argument): expected $expected, got $got" >&2
     exit 1
    }
   else
    status=$?
    printf '%s\n' "WASM $artifact ($export, argument $argument): host exited $status" >&2
    exit "$status"
   fi
   assertions=$((assertions+1))
  done
 done <<EOF
$rows
EOF
 [ "$assertions" -gt 0 ] || {
  echo "No Wasmtime assertions selected; use wasm-browser and the browser host tests" >&2
  exit 2
 }
 echo "WASM host checks passed ($assertions assertions)"
)
