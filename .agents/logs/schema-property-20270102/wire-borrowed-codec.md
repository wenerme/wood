# Borrowed implementation of existing wire codec helpers

Base eb91d7028c596bcf8196dcb2a5c978b665863b3c plus verified
wood.json.field_view implementation. The existing wire helpers formerly
made an owned selected DOM clone through wire_field even to check a
scalar kind or inspect a single array element. On a wrong-type field
containing a large nested structure this was wasted copying.

Keep every public function name and return/error type unchanged.
One private borrowed field lookup maps the existing strict Wood JSON
selected duplicate/skew/nonobject diagnostics to exactly the existing
wire errors. Scalar fields check presence/null/shape without a DOM
copy, owned string/number return still copies the requested scalar.
required and required_kind clone only after successful validation.
optional_kind/content borrow, including the existing deliberate
acceptance of explicit null. array_at borrows the array and copies
only the selected returned element (a null element is still valid).
Missing vs explicit null and all old expected-type labels unchanged.
Unknown duplicate members and exact numeric lexemes remain in the
original source DOM. No new public wire representation, capability,
network, validation of unrelated members or inferred provider rules.

Targeted tests pin existing presence, exact signed/unsigned numbers,
array return semantics, nested wrong type and diagnostic strings,
selected duplicates and malformed object buffers. Existing native
provider consumers serve as regression evidence. No measured
performance assertion yet. Actual compiler verification completed below.

Actual pinned Blood 0.0.30 (#b47e811c), isolated eb91d702
wire/json/schema/OpenAI/Anthropic dependencies plus verified borrowed
JSON field implementation. BLOOD_JOBS=1, verdict cache disabled: check
passed, lint zero findings, Native343/343 across wood.api.wire,
wood.api.openai, wood.api.anthropic and independent OpenAI metadata
probe, including three new wire diagnostic/lexical test groups.
Existing freestanding OpenAI metadata probe built and Wasmtime v52.0.1
returned 1, 1,033,328 bytes, zero imports. No live API, new performance
measurement or broader provider coverage claim.
