#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/postgres/lex/operator_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-pg-operator/operator.peggy" \
  --target blood --capture --private --bindings "$ROOT/tools/peg-wode-pg-operator/bindings.json" \
  --namespace-name wood.lang.postgres.lex.operator_generated --start-rule op_token --start-rule other_operator \
  --start-rule comparison_operator --start-rule sum_operator --start-rule product_operator --start-rule power_operator > "$TMP"
mv "$TMP" "$OUTPUT"
