#!/usr/bin/env bash
# Generate with the actual pinned Woody from the trusted, audited local closure.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/lex/generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-parameter/capture.peggy" \
  --target blood --capture --private \
  --bindings "$ROOT/tools/peg-wode-sqlite-parameter/bindings.json" \
  --namespace-name wood.lang.sqlite.lex --start-rule parameter_token > "$TMP"
mv "$TMP" "$OUTPUT"
