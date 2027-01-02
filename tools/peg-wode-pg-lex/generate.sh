#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/postgres/lex/generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg bundle generate --target blood --namespace-name wood.lang.postgres.lex.generated \
  --start-rule numeric_token --start-rule integer_token --start-rule dollar_tag \
  --start-rule string_continuation --start-rule _ --start-rule line_comment \
  --start-rule block_comment --start-rule EOF \
  "$ROOT/tools/peg-wode-pg-number/capture.peggy" "$ROOT/tools/peg-wode-pg-trivia/capture.peggy" > "$TMP"
mv "$TMP" "$OUTPUT"
