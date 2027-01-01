# Nested actions with provably empty inherited label prefix

This V2 scoped generator admission increment targets actual PostgreSQL
Wode lexical rules. A nested action is admitted only beneath a directly
named captured alternative/group/repetition/optional subtree whose
outer visible named-label prefix is empty. The outer label itself is
registered only after its expression completes, matching Peggy's
lexical scope. Every nested path node must be uniquely owned; shared
ancestors and ambiguous reuse are refused. No named local label may
appear between the captured label boundary and nested action;
anonymous local plucks retain their previous narrower isolation rules.

The nested action's own direct named labels and predicates are validated
independently with the existing V2 contract. Outer scope restrictions
are checked before nested-local binding manifests so a nonempty inherited
prefix produces explicit Unsupported, not a misleading local contract
mismatch. A nested Action below an unlabeled outer action child,
under a non-isolating direct capture, or with a nonempty preceding outer
label prefix remains unsupported. This includes valid Peggy grammars
whose nested action doesn't happen to read a visible outer label:
we cannot silently discard inherited context. General inherited
action bindings, nested named label scope and arbitrary JS remain
future work.

No generated function signature or emitter changes: existing
`peg_c` / `peg_e` paths execute each admitted nested action with its
own local captures; its result flows naturally through outer repeated
capture, grouping and choice. Trusted hook None remains typed
SemanticHookFailed and cannot become normal parse rejection through
repetition, ordered choice or text capture. Manifest V2 remains unchanged.
No initializer, arbitrary JS execution or implicit closure translation.

## Exact Wode PostgreSQL rules

From pinned Wode commit 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
file packages/wener-miniquery/src/postgres/grammar/tokens.peggy,
Git blob cb292113a3fb94991001fd63cabdfeae28ee1fcb, two byte-identical
source slices are included:

- [3231,3325): actual quoted_identifier.
- [4546,4643): actual single_quoted_string.

Both use inner quote-doubling actions inside the first named
repeated capture, then join the captured parts. No Wode dependencies
or grammar rewriting are needed for these two rules. Synthetic
NestedLocal, NestedPredicate and NestedChoice exercise an inner
action's own direct labels/predicate/alternative; NestedFault,
FaultChoice and FaultText are explicit host-fault injection examples
not included in reference parity. Exact source provenance and offsets
are in origin.json.

The manifest binds all sites to separate trusted native Blood hooks.
Results are actual Text/List captures, preserving UTF-16 code units
including raw/escaped quotes, controls and lone surrogates.
The paired reference runs only the reviewed hash-pinned fixture,
not external grammar text. 383 input/start pairs (304 accepted,
79 rejected) cover all 128 raw ASCII units in both quote families,
empty/nonempty identifier rule distinction, quote doubling, missing
closers, Unicode and control bytes, inner label/predicate and captured
choice outputs. Separate typed resource/fault tests preserve host
failure semantics.

## Verification

    node tools/peg-wode-nested/verify-origin.mjs /path/to/pinned/wode
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-nested/oracle.cjs
    tools/peg-wode-nested/verify.sh /path/to/scratch

This proves two actual Wode token rules, not full PostgreSQL grammar.
General Wode nested action scopes (e.g. Search ComparisonExpr with
preceding modifier label), initializers, broader typed AST values,
and dynamic bounds remain separate milestones. All original snapshots
and generation APIs are preserved.
