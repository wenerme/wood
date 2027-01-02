#!/usr/bin/env bash
# Existing Identifier regeneration entry point delegates to canonical four-start program.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
exec "$ROOT/tools/peg-wode-sqlite-name-path/generate.sh" "$@"
