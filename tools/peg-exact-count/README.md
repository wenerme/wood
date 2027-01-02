# Scoped typed exact Any count: D1

This is a narrow additive generator capability, not general JavaScript
repetition support or full PostgreSQL `string_literal` support. It targets
the direct discarded-value count in a lexical action. The separate inherited
predicate-inside-Text problem remains D2; see `tools/peg-wode-pg-dynamic`.

Version 3 bindings preserve the existing strict `{version, bindings}` root
object; ordinary V2 action and predicate records are unchanged. The new
`kind: "exact_count"` record pins exact opaque source body, byte span and
ordered lexical labels. `ScopedExactCountBinding`, `exact_count_sites`,
`generate_scoped_exact_count_parser` and its private form expose the typed
contract. Woody dispatches version 3 only through `--capture [--private]
--bindings`. Version 1/2 and action-free generators retain prior behavior.

The native hook signature is `fn hook_count(labels: Vec<NamedCapture>) ->
Option<u64>`, receiving borrowed captures without ambient input/current-pos
or mutation semantics. Only explicit trusted typed hooks are compiled; host
source is never emitted or executed. Count body is validation data, not a JS
implementation. The authored hook must map the bound to a nonnegative
integer count under the stated subset; Peggy5.1.1 JS ToInt32 coercion and
stale savedPos semantics are deliberately not inferred. The hard limit proxy
of 1 Mi UTF16 units is below signed ToInt32 overflow.

The admitted shape is a uniquely owned, direct unlabeled exact function-bound
repetition of `Any` with no delimiter inside an Action with no inherited
prefix. The repeated result is discarded by that direct action and therefore
needs no captured array. The count is called once with the exact preceding
lexical captures, checked against the hard ceiling, remaining input and the
shared work/depth budget. Zero advances nothing; a short input is ordinary
mismatch (choice may backtrack); invalid/missing native hook result is
SemanticHookFailed; oversized count is InputLimit; insufficient work budget
is StepLimit. No unchecked addition, unbounded count loop, allocation of
repeated captures, or treating a resource error as mismatch. Generated
ordinary emitters for the admitted node fail closed if reached outside the
inline owner. Exact count on non-Any, range/variable/delimited count,
capture-producing labeled or nested dynamic paths, missing/duplicate/stale
bindings, label mismatches, and unused bindings remain refused.

Independent Peggy5.1.1 synthetic reference executes only explicitly reviewed
fixed fixture bodies: three ordinary starts 30 cases (20 accepted/10
rejected), including zero, UTF16 astral count, short-input rollback and
fallback. Two additional native resource-control starts intentionally bind
an oversized count and a refusing hook and require errors rather than their
empty fallback. They are not claimed as Peggy parity cases.

```
node tools/peg-exact-count/reference.mjs PEGGY --check
woody peg generate --capture --bindings tools/peg-exact-count/bindings.json --namespace-name wood.examples.peg_exact_count_generated --start-rule Ascii --start-rule Unicode --start-rule Fallback --start-rule HighCount --start-rule FailedHook tools/peg-exact-count/count.peggy
```

Candidate source-only: generated code has not yet been built; the standalone
template is outside the workspace pending actual Woody generation and
native/WASM verification. Do not claim D2/full PostgreSQL string-literal
support until separately verified.
