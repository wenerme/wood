#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/lex/identifier_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-type-name/type_name.peggy" \
  --target blood --capture --private --static-starts --bindings "$ROOT/tools/peg-wode-sqlite-type-name/bindings.json" \
  --namespace-name wood.lang.sqlite.lex.identifier --start-rule Identifier --start-rule ObjectIdentifier --start-rule QualifiedName --start-rule ColumnPath --start-rule TypeWord --start-rule TypeName > "$TMP"
mv "$TMP" "$OUTPUT"
