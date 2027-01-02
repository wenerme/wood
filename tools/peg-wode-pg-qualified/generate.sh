#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/postgres/lex/qualified_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-pg-qualified/qualified.peggy" \
  --target blood --capture --private --bindings "$ROOT/tools/peg-wode-pg-qualified/bindings.json" \
  --namespace-name wood.lang.postgres.lex.qualified_generated --start-rule identifier \
  --start-rule target_alias --start-rule relation_name --start-rule column_name --start-rule function_name > "$TMP"
mv "$TMP" "$OUTPUT"
