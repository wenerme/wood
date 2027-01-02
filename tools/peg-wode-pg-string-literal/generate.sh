#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/postgres/lex/string_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-pg-dynamic/string_literal.peggy" \
  --target blood --capture --private --bindings "$ROOT/tools/peg-checked-text/bindings.json" \
  --namespace-name wood.lang.postgres.lex.string_generated \
  --start-rule single_quoted_string --start-rule string_literal > "$TMP"
mv "$TMP" "$OUTPUT"
