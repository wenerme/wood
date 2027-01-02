#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/pragma/generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-pragma/pragma.peggy" \
 --target blood --capture --private --bindings "$ROOT/tools/peg-wode-sqlite-pragma/bindings.json" \
 --namespace-name wood.lang.sqlite.pragma --start-rule WritePragma > "$TMP"
mv "$TMP" "$OUTPUT"
