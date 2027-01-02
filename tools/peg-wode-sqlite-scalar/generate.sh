#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/lex/scalar_null_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-scalar/null.peggy" \
  --target blood --namespace-name wood.lang.sqlite.lex.scalar.null_generated --start-rule E_NULL > "$TMP"
mv "$TMP" "$OUTPUT"
