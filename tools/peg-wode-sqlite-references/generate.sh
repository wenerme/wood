#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
WOODY=${1:?Usage: generate.sh /path/to/woody [output.blood]}
OUTPUT=${2:-"$ROOT/pkg/lang/sqlite/references/generated.blood"}
TMP=$(mktemp "${OUTPUT}.tmp.XXXXXX")
trap 'rm -f "$TMP"' EXIT
"$WOODY" peg generate "$ROOT/tools/peg-wode-sqlite-references/references.peggy" \
 --target blood --capture --private --bindings "$ROOT/tools/peg-wode-sqlite-references/bindings.json" \
 --namespace-name wood.lang.sqlite.references --start-rule DdlReferences > "$TMP"
mv "$TMP" "$OUTPUT"
