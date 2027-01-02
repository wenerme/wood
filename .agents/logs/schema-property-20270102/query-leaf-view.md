# Borrow final Query leaf only when owned result is needed

Exact e3da754c10056e9523d2a95742dbbb5537b408fd after strict JSON
field_view. Existing Query.resolve_at borrowed intermediate path values
but always allocated an owned final Presence.Value. The internal
IS NULL, IS BOOLEAN and scalar checks immediately inspect that value,
including large object/array leaves, so the copy was unnecessary.
Internal read_value also cloned the already-owned final value again.

Private resolve_at_view borrows through the whole path; no new public
type or wrapper. None means missing, including null/nonobject/array
intermediates; explicit null leaf is Some(Null). Public resolve still
validates path and materializes the existing owned Presence, exactly
as other consumers expect. Internal scalar checks convert directly
from borrowed leaf; null/Boolean checks inspect it without owning the
subtree; computed/raw collection paths materialize a single owned
nonnull value when the ReadValue contract requires it. Selected
duplicate/malformed errors unchanged and continue preceding any
comparison. No parser, expression type, ordering, numeric conversion,
short-circuit or evaluation-policy changes. No performance claim before
measurement.

Tests compare actual IS NULL/IS BOOLEAN on missing and explicit null,
non-object/missing paths, large-ish object leaf (non-null/non-boolean),
scalar rejection, selected duplicate, final owned exact lexical array
and collection-length evaluation. Existing Wode own-path tests,
MiniQuery/Document Query contracts and existing consumer are regression
targets. Actual compiler/native and portable verification completed below.

Actual Blood 0.0.30 (#b47e811c) isolated dependency scope e3da754
plus verified field_view source; relevant Query and JSON base files
unchanged relative to the prior eb91 scope. Max one job, verdict
cache disabled: check pass, lint zero findings, Native40/40 across
wood.query.eval, wood.query.doc and existing separate query-doc consumer.
New two predicate/owned-output tests included. Two temporary negative
compiler probes rejected as expected: returning resolve_at_view(local,
Path.new([...]),0) from a function with local freshly parsed DOM
(view_escapes), and assigning local=.Null before using the returned
Some(value) view (live_view). Even a temporary Path argument does not
change the view's owning DOM lifetime.

Existing freestanding query-doc smoke rebuilt and actually invoked
with Wasmtime v52.0.1, returned 1, 341,494 bytes, zero imports. No new host dependency or measured
performance assertion.
