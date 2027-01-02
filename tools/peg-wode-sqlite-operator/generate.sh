#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/lex/operator_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-operator/operator.peggy" \
  --target blood --capture --private --static-starts --bindings "$ROOT/tools/peg-wode-sqlite-operator/bindings.json" \
  --namespace-name wood.lang.sqlite.lex.operator --start-rule binary_operator --start-rule null_operator --start-rule pattern_operator --start-rule PrefixOperator --start-rule E_AND --start-rule E_OR > "$TMP"
mv "$TMP" "$OUTPUT"
