# PostgreSQL action-free numeric and dollar-tag closure

These exact seven upstream Wode rules come from the pinned revision and source
spans in `origin.json`. This is not a full SQL lexer/parser; only the explicit
three starts numeric_token, integer_token and dollar_tag are admitted. Whole
input recognition and exact UTF-16 string capture are compared independently.
The complete upstream source's host initializer/actions are never executed.

Peggy 5.1.1's `merge-character-classes` optimizer never returns an inverted
class from `asClass`. A multi-alternative choice with such a barrier cannot
collapse entirely into a class through adjacent positive-class merging. This
proof propagates only through a rule alias, text wrapper and multi-alternative
choice containing a proven barrier. It is bounded (32 recursion levels, 256
visited nodes per choice) and unknowns remain conservative. No changes to
actual generated UTF-16/codepoint matching, positive-only merge refusal,
non-ASCII case-insensitive refusal, or resource limits. This admits Wode's
actual ident_start rule (ASCII positive class / inverted Unicode class), and
its two alias choices, without silently treating all Unicode cases as safe.

The exact pre-change Woody build from 538f54b (native SHA-256
7309a4b8ca8cf6854cdf62a864cea31f9ff3de08e56c01ef23a0796317251622) rejected
this closure (exit 2, actual `baseline-diagnostic.json`). The independent
Peggy fixture uses only the structurally inspected action-free closure:
753 cases, 92 accepted, 661 rejected, with exact UTF-16 strings including
isolated surrogates, non-BMP, boundary chars and malformed numeric/dollar tags.

Reproduce the independent expectations:

    node scripts/prepare-peg-wode-pg-number.mjs /path/to/wode /path/to/peggy --check

The independently generated `examples/peg-wode-pg-number-generated/expected.blood`
uses numeric UTF-16 code units so lone surrogate values need no invalid UTF-8
source strings. The independently consumable parser package has no dependencies.
Regenerate against Woody with explicit starts:

    woody peg generate --capture --namespace-name wood.examples.peg_wode_pg_number_generated --start-rule numeric_token --start-rule integer_token --start-rule dollar_tag tools/peg-wode-pg-number/capture.peggy

Compare emitted source with `examples/peg-wode-pg-number-generated/generated.blood`.
The package checks all 753 cases with native recognition and exact captures,
explicit start names, default start and a low resource limit control. Build the
exported smoke as freestanding WASM. See `receipts/verified.json`.
