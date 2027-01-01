#!/usr/bin/env sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$root"
blood=${BLOOD_BIN:-blood}
wasmtime=${WASMTIME_BIN:-wasmtime}
[ "$#" -eq 1 ] || { echo "usage: $0 SCRATCH_DIRECTORY" >&2; exit 2; }
mkdir -p "$1"
scratch=$(CDPATH= cd -- "$1" && pwd)
work=$(mktemp -d "$scratch/wood-search-typed.XXXXXX")
export BLOOD_TOOLCHAIN=local BLOOD_NO_VERDICT_CACHE=1
case $("$blood" --version) in "blood 0.0.30 "*) ;; *) echo "Blood 0.0.30 required" >&2; exit 1;; esac
"$blood" --frozen build wood.app.woody.main -o "$work/woody"
"$work/woody" peg generate tools/peg-wode-search-grammar/capture.peggy \
    --capture --bindings tools/peg-wode-search-grammar/bindings.json \
    --namespace-name wood.lang.search --private > "$work/generated.blood"
cmp "$work/generated.blood" pkg/lang/search/generated.blood
# Verify from a standalone workspace without the PEG compiler package.
standalone="$work/standalone"
mkdir -p "$standalone/pkg/lang" "$standalone/examples"
cp -R pkg/lang/search "$standalone/pkg/lang/"
cp -R examples/search-typed "$standalone/examples/"
cat > "$standalone/workspace.blood" <<'MANIFEST'
Workspace {
    members:["pkg/**","examples/*"]
    toolchain:"0.0.30"
}
MANIFEST
cd "$standalone"
"$blood" check --offline
"$blood" lint pkg/lang/search --offline
"$blood" lint examples/search-typed --offline
"$blood" test wood.lang.search --offline --engine native
"$blood" test wood.examples.search_typed --offline --engine native
"$blood" build wood.examples.search_typed.main --release --offline -o "$work/native"
"$work/native"
"$blood" build wood.examples.search_typed.wood_search_typed_smoke --release --emit cdylib --target wasm32-unknown-unknown --offline -o "$work/search.wasm"
[ "$("$wasmtime" run --invoke wood_search_typed_smoke "$work/search.wasm")" = 1 ]
# Negative privacy test is another copied workspace; no positive
# consumer or repository source is changed.
negative="$work/negative"
cp -R "$standalone" "$negative"
cd "$negative"
cat > examples/search-typed/main.blood <<'NEGATIVE'
namespace wood.examples.search_typed
@export("wood_search_typed_smoke")
pub fn wood_search_typed_smoke()->u32{
    let captured:wood.lang.search.Capture=.Null
    if captured is .Null{1u32}else{0u32}
}
pub fn main()->u8{0u8}
NEGATIVE
if "$blood" check examples/search-typed --offline >"$work/private-diagnostic.log" 2>&1; then
    echo "Private generated Capture unexpectedly accessible" >&2; exit 1
fi
grep -F "wood.lang.search.Capture is not bound" "$work/private-diagnostic.log" >/dev/null
echo "Typed Search package and private boundary verified; artifacts retained at $work"
