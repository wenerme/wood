#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/lex/trivia_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-trivia/trivia.peggy" \
  --target blood --namespace-name wood.lang.sqlite.lex.trivia_generated \
  --start-rule '_' --start-rule '__' --start-rule white \
  --start-rule line_comment --start-rule block_comment > "$TMP"
mv "$TMP" "$OUTPUT"
