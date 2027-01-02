#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/create_table/generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-create-table/create_table.peggy" \
 --target blood --capture --private --bindings "$ROOT/tools/peg-wode-sqlite-create-table/bindings.json" \
 --namespace-name wood.lang.sqlite.create_table --start-rule DdlCreateTable > "$TMP"
mv "$TMP" "$OUTPUT"
