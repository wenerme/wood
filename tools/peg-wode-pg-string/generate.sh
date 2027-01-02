#!/usr/bin/env bash
# The simple-string facade shares the canonical dual-start generated program.
# The first/default start remains single_quoted_string.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
exec "$ROOT/tools/peg-wode-pg-string-literal/generate.sh" "$@"
