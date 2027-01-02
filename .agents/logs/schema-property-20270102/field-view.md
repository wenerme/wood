# Duplicate-safe borrowed JSON fields

Base eb91d7028c596bcf8196dcb2a5c978b665863b3c with the verified
child-access/batch-property consumer migrations layered for Search.
Pinned upstream std/json/value.blood blob
6de015653372ba9edb716bebc79c2cf04bb3b8e3 documents std.json.Value.get_view
(last duplicate wins, truncates malformed parallel buffers) and
get_first_view. Neither has Wood's selected-key ambiguity policy.

New small wood.json.field_view uses the same strict selected own-member
semantics as field, but borrows only after scanning all object keys.
None means absent; Some(Null) means explicit null; false/zero/empty/raw
numeric text unchanged. Skewed buffers fail even if key absent;
selected duplicate fails even if the first value was null, while
unselected duplicate extension pairs remain untouched. No general DOM
validation, path resolution or editing added. The owned wood.json.field
retains std.FieldPatch semantics by delegating and cloning only the
existing selected nonnull member. Unchanged patch checks ambiguity by
borrowing rather than making an unused child copy.

Two real consumers migrate without changing public output types.
Search optional raw checks borrow the items array and members;
its full raw admission and typed response projection remain identical.
Query own-path traversal borrows intermediate subtrees, materializes
only selected final Presence.Value, preserves selected duplicate errors,
Missing/Null and no array traversal. Input raw DOM remains immutable.
No claim of zero allocation (ordinary duplicate diagnostic and final
owned result may allocate), no cost measurement yet, no new capability.

Actual compiled borrow and native/portable verification completed below.

Actual Blood 0.0.30 (#b47e811c) isolated dependency workspace from
eb91d702 plus already verified child/batch source where required;
max1 job, verdict cache disabled. Check passed, lint zero findings.
Native67/67 across wood.json,wood.query.eval,wood.query.doc,
wood.service.search,wood.examples.query_doc,
wood.examples.search_schema_contract. New field-view cases and
nested path ownership test passed; existing selected duplicate,
missing/null, no array traversal, structural Search admission and
typed/dynamic parity tests unchanged.

Two independent temporary negative checks were both refused by actual
compiler (source operations described below; not installed in main workspace):
- Returning field_view(local,"x") from a function without a borrowed
  parameter where local is a freshly parsed DOM: view_escapes.
- Binding Some(value) from field_view(local,"x"), then assigning
  local=.Null before reading value.is_number(): live_view.
These prove the nested optional view preserves the source lifetime and
cannot outlive or be used across mutation of its owner in the tested cases.

Existing freestanding query-doc smoke built and Wasmtime invoked, returned
1, 340,740 bytes and zero imports; no new host requirements. No performance measurement is asserted.
