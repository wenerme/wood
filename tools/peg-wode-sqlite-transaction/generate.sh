#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/transaction/generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-transaction/transaction.peggy" \
 --target blood --capture --private --bindings "$ROOT/tools/peg-wode-sqlite-transaction/bindings.json" \
 --namespace-name wood.lang.sqlite.transaction --start-rule Transaction > "$TMP"
mv "$TMP" "$OUTPUT"
