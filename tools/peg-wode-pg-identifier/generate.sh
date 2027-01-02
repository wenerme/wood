#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/postgres/lex/identifier_generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-pg-identifier/identifier.peggy" \
  --target blood --capture --private --bindings "$ROOT/tools/peg-wode-pg-identifier/bindings.json" \
  --namespace-name wood.lang.postgres.lex.identifier_generated --start-rule bare_identifier \
  --start-rule quoted_identifier --start-rule label > "$TMP"
mv "$TMP" "$OUTPUT"
