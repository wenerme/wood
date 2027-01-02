#!/usr/bin/env bash
# The unsigned facade shares the dual-start canonical generated program.
# Preserve this existing reproducible entry point without duplicating a parser.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
exec "$ROOT/tools/peg-wode-sqlite-signed-number/generate.sh" "$@"
