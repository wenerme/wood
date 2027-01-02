#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
exec "$ROOT/tools/peg-wode-sqlite-type-name/generate.sh" "$@"
