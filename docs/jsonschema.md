# JSON Schema representation and authoring

`wood.jsonschema` is a capability-free, transport-independent domain for
constructing and carrying JSON Schema documents. Its separate bounded
structural validator handles an explicit subset, not general JSON Schema,
and does not impose OpenAI, Anthropic, MCP, or other providers' restrictions.

The independent official member-validation fixtures include 65 newly
covered required, properties, and additionalProperties cases.
Wood and the Python reference match the upstream goldens. Ajv 8.21.0
is independently checked with two explicitly recorded divergences on
empty required names and ordinary __proto__ properties; these
do not override official expectations. See [member evidence](../.agents/logs/schema-property-20270102/member-official.md).

## Existing Blood facilities

Blood 0.0.30 already supplies `std.JsonSchema` and
`@derive(std.JsonSchema)`, an emission-only Draft 2020-12 subset with
`std.Json` field conventions. `Schema.from_type<T>()` uses that emitter;
Wood does not duplicate derive or its primitive/container schemas. Its
upstream limits include recursive types (manual root definitions required),
no automatic reference hoisting or dialect marker, and distinctions between
wire aliases/refinement predicates/decoder behavior and emitted schema.
See the pinned [Blood schema contract](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/std/json/schema.blood).
The official [MCP schema wrapper](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/mcp/schema.blood)
is narrower: a compact validated JSON object declaring top-level
`type: object`. It does not validate instances. There is no independent
JSON Schema package in the pinned official package catalog. Neither package
is introduced as a transport dependency here.

The supported authoring shapes follow the Draft 2020-12
[core](https://json-schema.org/draft/2020-12/json-schema-core) and
[validation](https://json-schema.org/draft/2020-12/json-schema-validation)
vocabularies: object or boolean documents, seven common type names (including
integer), properties, required, additionalProperties, items, simple type
unions, enum, const, title, description, comments, default, examples,
format and lifecycle/directional metadata, anyOf/oneOf/allOf,
`$id`, `$anchor`, `$dynamicAnchor`, `$ref`, `$dynamicRef` and `$defs`. `with_dialect` records an explicit `$schema` URI but never
implies validation; a dialect is not inserted automatically. More keywords,
including vendor extensions, can be represented verbatim as JSON via
`with_keyword`. Provider-specific restrictions and transformations belong
above this package.

## Typed service metadata remains descriptive

For Wood-owned, closed request DTOs, derive both `std.Json` and
`std.JsonSchema` on the same types. `wood.service.Operation.typed<I,O>`
then supplies the input and output schema directly to dynamic discovery;
the service implementation can decode those exact request types and
`wood.service.invoke_typed<I,O>` can invoke the selected runtime. No
provider-native schema or client dependency is required.

Compiler-derived tagged enums and omitted `std.FieldPatch<T>` fields are useful
for service methods that need a discriminator and absent/null/value
semantics. Structural validation of the emitted schema is optional and
does not replace the typed codec or cross-field domain checks. In particular,
Draft 2020-12 accepts an exact integral exponent representation such as
`1e2` for an integer; the pinned Blood `u64` decoder rejects that wire
spelling. Schema validation therefore must not be treated as proof that
every admitted value is decodable or executable by a service.

## Construct a tool parameter schema

The public type is `wood.jsonschema.Schema`. Example (inside a function
which propagates `wood.jsonschema.Error`):

    let root = wood.jsonschema.Schema.typed(.Object)
    let root = wood.jsonschema.Schema.with_property(move root, "name",
        wood.jsonschema.Schema.typed(.String))?
    let root = wood.jsonschema.Schema.with_required(move root, ["name"])?
    let root = wood.jsonschema.Schema.with_additional_properties(move root,
        wood.jsonschema.Schema.boolean(false))?
    assert root.encode() == "{\"type\":\"object\",\"properties\":{\"name\":{\"type\":\"string\"}},\"required\":[\"name\"],\"additionalProperties\":false}"

Convert to the standard JSON DOM via `Schema.into_value(move schema)` (no
clone), or use `Schema.as_value(schema)` for a borrowed view. A tool/client
wire representation that stores `std.json.Value` need not depend on a new
schema encoding or reparse encoded text. `Schema.keyword(schema, key)`
returns an owned Option<Value>: `None` is absence, while `Some(Null)`,
`Some(false)`, zero and empty values remain distinct.

For typed child access, `Schema.property(schema, name)`,
`Schema.definition(schema, name)` and `Schema.items(schema)` return
`Option<Schema>`, cloning only the selected child. Missing members return
None; malformed present keyword containers or non-schema children produce
a typed error. Boolean children remain Boolean schemas. These methods do
not resolve references or run validation.

`Schema.with_properties(move schema, move changes)` batches ordered
property edits, preserves old member order, replaces existing names in
place and appends new ones. Duplicate update names and malformed maps
are rejected; an empty edit is a no-op. It does not change required or
additionalProperties implicitly.

OpenAI strict Structured Outputs users can opt into the bounded, portable
`wood.api.openai.schema.check_strict_object_shape(schema, work_limit)`
check before attaching an admitted schema to a Chat or Responses request.
It verifies the closed-object/required-property shape for its documented
subset without rewriting the schema, and reports unsupported constructs
explicitly. It is not a promise of full provider or model acceptance.

## Fidelity and admission policy

- The authoritative representation is `std.json.Value`, not a typed,
  closed enumeration of keywords. Raw parse accepts JSON object and
  boolean schema documents, including unknown or malformed *keyword* values
  in provider-specific inputs. It does not attest validity against a
  meta-schema. Typed builders enforce structural construction rules.
- Byte parsing validates UTF-8; both string and byte parsing reject
  unpaired Unicode surrogates using the strict standard Doc parser.
  A subsequent parse of the original JSON into Value retains exact number
  lexemes, including exponent notation, negative zero, and numbers beyond
  i64/u64/f64. Doc is not converted to Value because that conversion may
  normalize number lexemes in this compiler. An accepted round trip is
  semantic plus retained number lexemes and member ordering, not exact
  original bytes (whitespace and string escapes can normalize).
- Duplicate names are rejected in *every* JSON object, including opaque
  extensions and literal-valued keywords: duplicate semantics are undefined
  in the JSON Schema data model. This is stricter than provider wire
  preservation of duplicate unknown keys. An explicit `with_keyword`
  replaces a unique existing name in its original position; it does not
  append a duplicate or erase any other extension. A new name is appended.
  The typed properties/definitions setters replace only their selected
  member and refuse a non-object existing keyword value.
- A manually assembled Value is checked for malformed key/value buffers,
  invalid numeric text (the standard writer would otherwise emit null),
  duplicate names, and standard maximum JSON depth before it becomes a
  Schema. Duplicate recognition uses a temporary standard map per object,
  without changing DOM order. Parse input numbers are already checked by
  std and are not separately parsed again. Builder operations consume a
  Schema, validate incoming values and check composition depth; nested
  properties/definitions can clone the owned keyword value. This is a
  deliberate authoring representation, not an assertion of zero-copy edits.
- Empty enum/combinator/type-union builder lists are rejected; duplicate
  required/type names are rejected. Literal enum instances are not
  canonicalized or deduplicated, and defaults are not evaluated.
- Boolean schemas may be carried unchanged but cannot acquire object
  keywords through these methods. No automatic conversion of booleans
  into object constraints is performed.

## Structural validation (explicit subset)

For schema authoring and discovery, `wood.jsonschema.check_schema(schema,
work_limit)` admits the complete document against the same supported
structural subset without supplying or evaluating an instance. In particular,
`false`, contradictory numeric/cardinality constraints and a local cyclic
reference may be structurally valid. No validation of a sample, service
invocation, caching, access authorization or meta-schema completeness is
implied. This allows consumers of `Operation.typed<I,O>()` or externally
discovered contracts to explicitly inspect their input/output schemas
independently of typed decoding or dispatch.

Both schema-only preflight and ordinary/staged instance validation use one
shared schema admission path. The given limit covers DOM admission and
preflight; invoking ordinary validation later starts a separate budget and
rechecks the schema. A staged instance retains only the remainder of its own
aggregate work budget. For repeated validations of the same schema, callers
can explicitly prepare it once as described below.

The separate `wood.jsonschema.validate(schema, instance, work_limit)` accepts
an already admitted `Schema` and a `std.json.Value` and returns unit on a
match or a structured `ValidationError`. The supported constraints are:

- Boolean schemas and `type` (all seven kinds, or a nonempty union).
- `properties`, `patternProperties` (bounded sequence pattern subset),
  `required`, `additionalProperties` (boolean or schema),
  `propertyNames`, `dependentRequired`, `dependentSchemas`,
  and `prefixItems` plus `items` for positional and tail schemas.
- Inclusive `minimum` and `maximum`, numeric `exclusiveMinimum` and
  `exclusiveMaximum`, exact `multipleOf`, `enum` and `const`.
- `minItems`/`maxItems`, `minProperties`/`maxProperties`,
  `minLength`/`maxLength`, and exact `uniqueItems`.
- Match-count applicator `contains`, with `minContains` and `maxContains`,
  plus bounded local and same-instance `unevaluatedItems` / `unevaluatedProperties`
  coverage across admitted conjunction, disjunction, conditional, triggered
  dependencies and static same-document references.
- Logical applicators `allOf`, `anyOf`, `oneOf`, `not` and conditional
  `if`, `then`, `else`.
- Bounded same-document `$ref` via root (`#`), recognized schema-location JSON
  Pointers and static anchors; absolute and bounded relative `$id` names
  static document-local resources with RFC3986 component resolution and no
  retrieval or URI alias normalization.
- Non-asserting `title`, `description`, `$comment`, `default`, `examples`,
  `deprecated`, `readOnly`, `writeOnly`, `format`,
  `contentMediaType`, `contentEncoding`, and `contentSchema`.
  The default is never applied and annotations never grant capabilities.

All schema positions are preflighted **before** instance evaluation; even an
unsupported keyword inside an absent property fails with `Unsupported`. This
is deliberately stricter than a general dialect implementation that can treat
unknown vocabulary as annotations. External and non-schema-location references,
relative resource IDs without an admitted hierarchical base,
legacy dependencies, format assertions, general regex beyond the bounded
sequence pattern subset (including patternProperties keys), legacy
array-form items, additionalItems, and unknown keywords are currently
unsupported. Representation remains able to carry these keywords. Invalid
keyword shapes return `InvalidSchema`. An invalid or duplicate member in
a `type` array or `required` now points to its exact index (not the whole
array); invalid container shapes still point to the keyword. Empty enum is
admitted as a valid unsatisfiable assertion, not a malformed schema.
This is a subset of 2020-12 semantics,
not a claim of full compliance or meta-schema validation. The incremental
coverage sections below describe earlier restrictions and their subsequent
expansion; the bounded relative static resource section defines the
current resource boundary, and the latest pattern-selected property
section defines current pattern coverage.

`Mismatch` identifies the first failing constraint in deterministic document
order with an instance JSON Pointer, a schema JSON Pointer and the keyword.
Missing required fields identify the would-be member pointer. An unpermitted
extra field identifies that actual member. Boolean `false` uses keyword
`false` and the containing schema location. `InvalidInstance` rejects skewed
object buffers, duplicate names and invalid manually assembled numeric text.
The four logical applicators follow [Draft 2020-12 Core §10.2.1](https://json-schema.org/draft/2020-12/json-schema-core#section-10.2.1):
all members, at least one, exactly one, and negation respectively. Array
applicators require a nonempty array of schemas; not requires one schema.
A conjunction reports its first failed child (including the branch index).
An unsuccessful alternative or negation reports its owning keyword pointer,
without pretending one failed branch is the only possible solution. The
validator returns no annotations or full branch-error trees; it may stop
evaluating once the Boolean result is determined, but preflight always
inspects every branch. Nonmatches are ordinary internal branch results, not
caught errors; attempted branches share one monotonically consumed work
budget. Unsupported, invalid-schema and limit errors are not negated or
treated as a non-match. Keywords in different branches do not merge property
sets: additionalProperties uses only its own schema object's properties.
Only local and successful allOf/anyOf/oneOf unevaluatedProperties/unevaluatedItems
coverage is provided; no general annotation collection is implemented.

### Local references (bounded, self-contained)

The authoring layer already provides `with_definition` and `with_ref`.
The validator resolves the root `#` and local JSON Pointers through
recognized schema-valued locations. URI percent decoding of valid UTF-8
precedes pointer path splitting and token unescaping (~0/~1); an encoded
slash used as a name requires ~1. Empty member names, Unicode and escaped
names retain their identity. At each step from a schema object:

- `properties`, `dependentSchemas` and `$defs` at any admitted schema location
  consume a member name.
- `allOf`, `anyOf`, `oneOf` and `prefixItems` consume a canonical
  zero-based array index. Empty, hyphen, leading-zero, overflowing and
  out-of-bounds index tokens are invalid.
- `items`, `contains`, `unevaluatedItems`, `additionalProperties`,
  `unevaluatedProperties`, `propertyNames`, `not`,
  `if`, `then`, `else` and `contentSchema` select a schema directly.

The target must be a schema, not a map/array of schemas or arbitrary
JSON data under annotations, enum or const. No network, resource loading,
ID-based resource scopes, dynamic anchors/references or nested dialect declarations are supported.
An optional **root-only** dialect marker must be exactly
`https://json-schema.org/draft/2020-12/schema`. URIs over 4096 bytes or
pointers exceeding 64 tokens are resource limits. Malformed or missing
local targets are invalid schema; references going outside known
schema-location steps fail closed as Unsupported.

Every nested or root definition and reference is checked during preflight, even if
not evaluated. The same bounded resolver follows known schema steps
when validating the instance; preflight does not expand recursive ref
graphs. Each path step, canonical path copy, member lookup and array-index
parse is charged to the existing shared work budget. A reference applies
its target alongside sibling constraints as in [Draft 2020-12 Core
§8.2.3](https://json-schema.org/draft/2020-12/json-schema-core#section-8.2.3).
An explicit ref to contentSchema applies that schema to the current
instance because the caller now explicitly referenced a schema; this does
not decode any embedded content or apply the content annotation itself.

The instance path remains at the actual checked value; mismatch schemaPath
is the target's canonical document JSON Pointer (not a URI or a synthetic
path through reference edges). This does not attempt the standard's full
hierarchical reference-error output. Bounded recursive data is supported;
nonterminating or excessively deep reference evaluation returns `Limit`.
There is a combined evaluation and reference traversal depth limit of 128.
Each recursive resolver step and its transition to evaluation counts toward
this depth limit, including recursive reference cycles. A resource failure
never becomes a Boolean mismatch or negated acceptance.

The optional `python3 scripts/check-jsonschema-pointers.py` compares 62
literal cases using exact values and pinned jsonschema 4.26.0 with
external retrieval forbidden: 10 formerly unsupported official vectors
from [ref.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/ref.json)
and 52 additional controls for schema slots, URI/member escapes, large
numbers, sibling constraints and recursive data. Leading percent-encoded
slash is separately a Wood-only RFC6901 decoding control because the
reference implementation distinguishes pointer versus anchor before
unquoting the leading slash. Deliberately stricter pointer-to-data and
resource rejection tests are separate from the reference success count.
The portable bundled tool example reuses two nested object constraints
without an external resolver.

Wode's pinned
[`toJsonSchema.ts`](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/schema/toJsonSchema.ts)
uses Zod's JSON Schema emitter for service-facing representations; this
supports reuse of locally bundled contracts without making every emitted
Wode schema a supported instance-validation contract. The exact Blood
compiler's emitter still owns type generation; manually authored references
remain the way to describe recursive shapes.

Malformed JSON text should first be admitted using `wood.json.parse` or the
caller's existing decoder; the validation API receives an already decoded DOM.

### Count and uniqueness assertions

The six count keywords require a nonnegative mathematical integer at schema
preflight, including integral decimal/exponent forms and signed zero. Bounds
are compared exactly even beyond u64 within the admitted decimal resource
limits. Array counts count items, object counts count admitted unique
member names. String counts use the standard Blood Unicode scalar iterator:
a supplementary emoji is one character, a base plus combining mark is
two, CRLF is two, and a multi-code-point grapheme may count as several.
These are neither UTF-8 byte counts nor UTF-16 code-unit counts nor
grapheme clusters. Non-applicable instance types are unaffected; the
keyword value is still checked even on an unvisited branch. No regex
or legacy tuple vocabulary is introduced.

`uniqueItems` requires a Boolean schema value; false imposes no assertion.
True compares later array items with earlier ones using the same exact JSON
semantic equality as const/enum: object order is irrelevant, array order
matters, 1/1.0/1e0 are equal, signed zeros equal, distinct wide numbers are
not rounded together, booleans differ from numbers, and string normalization
is not performed. Each comparison consumes the common work budget; this
initial algorithm is bounded pairwise traversal rather than a speculative
hash/canonicalization engine. Large arrays can return `Limit` rather than an
unbounded uniqueness check. The first later duplicate item index is the
instance pointer for a uniqueness mismatch, while a count mismatch points
to its actual array/object/string. Full schema preflight and strict DOM
admission still apply, so duplicate object member names are invalid input.

Selected raw vectors (95 cases) from the pinned [JSON Schema Test Suite
8f7e745 validation/tests](https://github.com/json-schema-org/JSON-Schema-Test-Suite/tree/8f7e745/validation/tests)
cover min/max length, items and properties, and uniqueItems with Boolean
values and item schemas. Cases requiring prefixItems were originally excluded from this count
inventory and are tested separately below. Legacy tuple arrays remain
unsupported. The original MIT license is recorded in
[fixtures/reference/jsonschema-test-suite.LICENSE](../fixtures/reference/jsonschema-test-suite.LICENSE).
31 additional Wood cases cover code points vs graphemes, exact large
numeric equality, >u64 bounds and related controls. The optional
`python3 scripts/check-jsonschema-cardinality.py` independently checks
all 126 literal cases with pinned jsonschema 4.26.0, exact Python
integer/Decimal input; no rounded JavaScript-number oracle is used.

### Positional arrays and tail schemas

`prefixItems` implements the Draft 2020-12 positional subschema applicator.
It must be a nonempty array of schemas; each present instance item whose
index has a corresponding schema is evaluated against that schema. Missing
positions impose no assertion, so `minItems` remains the way to require
length. The existing `items` schema now evaluates only the remaining
elements, or all elements when there is no prefix in the same schema
object. `items: false` closes the tail without requiring every prefix
position. Non-array instances are unaffected. The `Schema.with_prefix_items`
builder enforces the nonempty schema list alongside the existing
`with_items` helper.

The prefix/tail offset is determined solely from adjacent keywords in the
same schema object, independent of member order. A prefix inside allOf or
a reference target does not offset the sibling items in an outer schema.
Preflight always checks every prefix and the tail, even if no instance
elements occur. Mismatch paths contain the positional schema index or the
tail schema location and actual instance index. Resource exhaustion
propagates from all recursive evaluations. No annotations are produced;
legacy array-form items is invalid, and additionalItems and
cross-applicator unevaluatedItems outside the successful allOf/anyOf/oneOf subset remain unsupported.

The pinned [items.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/items.json)
and 2020-12 prefix sections of [uniqueItems.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/uniqueItems.json)
provide 65 literal cases (MIT notice above). Another 22 Wood controls
cover member-order reversal, cross-applicator/reference independence,
count and exact numeric constraints. The independent development check
`python3 scripts/check-jsonschema-prefix.py` verifies all 87 through the
pinned jsonschema 4.26.0 array applicators, using exact input numbers and
Fraction for the separate multipleOf assertion. The tool fixture builds
and validates a tuple and tail through the same portable validator.

### Array match counts

`contains` applies one subschema to the entire array's individual elements,
independently of positional and tail schemas. It requires one match by default;
a same-object `minContains` replaces that minimum (zero is valid) and
`maxContains` optionally caps the count. The bound keywords require exact
nonnegative mathematical integers, including integral decimal forms and
values beyond u64 within existing admitted numeric limits. Without a
sibling `contains`, both count constraints have no assertion effect;
non-array instances are unaffected. Their schema value shapes and all
nested subschemas are still checked during full preflight. Count bounds
inside another applicator or reference target do not change the current
schema object's count. `Schema.with_contains` provides typed construction;
bounds can be supplied through `with_keyword`.

Candidate nonmatches are ordinary evaluator results; each attempted
comparison consumes the shared work budget, and resource/unsupported errors
are never counted as failure-to-match. With no annotations collected,
evaluation may end when the minimum is reached with no maximum, the maximum
is exceeded, or an admitted array cannot reach the required minimum.
A mismatch reports the actual array instance pointer and the explicit
bound's canonical schema location; the default minimum reports `contains`.
There is no evaluated-index annotation output; local unevaluatedItems
coverage is supported separately without cross-schema collection.

75 selected official vectors from the pinned [contains.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/contains.json)
exclude older tuple dialect and unsupported conditional cases. Another
31 Wood controls exercise exact numeric counts, zero bounds, absent
contains, sibling/reference scope and shared work. The optional
`python3 scripts/check-jsonschema-contains.py` checks all 106 literal
cases through pinned jsonschema 4.26.0's contains applicator with exact
integer/Decimal inputs and Fraction for any multipleOf assertion. The
portable tool fixture verifies these semantics without host dependencies.

### Object member dependencies

`dependentRequired` is a map from triggering property name to a unique
array of dependent property names (empty arrays are valid). A trigger is
member **presence**, including null, empty string, zero or false, not the
member's truthiness. Required dependents also need only be present.
`dependentSchemas` maps each trigger to a valid subschema that evaluates
the **entire same object** when the trigger occurs. Both apply only to
objects and remain independent of properties/additionalProperties,
other logical applicators and any reference target's own schema object.
No values are created, defaults applied, inferred authorization, or
annotation sets merged between them.

All dependency lists/subschemas are admitted at preflight, even if a
trigger is absent or the instance is not an object. Lookup comparisons
and dependent subschema evaluation consume the shared work budget; cycles
through references remain limited by the existing recursion depth.
Missing-dependent diagnostics identify the would-be member instance path
and the trigger/list index in the schema; dependent subschemas report
their actual recursive mismatch. Empty names, Unicode and JSON Pointer
escaping retain exact semantics. Legacy `dependencies` and
cross-applicator unevaluatedProperties outside the successful allOf/anyOf/oneOf subset remain unsupported. These keywords can be authored
with the existing `Schema.with_keyword` representation API.

52 selected modern official raw vectors from pinned
[dependentRequired.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/dependentRequired.json)
and [dependentSchemas.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/dependentSchemas.json)
exclude legacy dependencies. Another 29 Wood controls exercise absent
and false/null values, whole-object application, exact numeric equality,
escaped names and local references. The optional exact-reference
`python3 scripts/check-jsonschema-dependencies.py` checks all 81 literal
cases using jsonschema 4.26.0. The portable tool fixture demonstrates
conditional structural requirements for cursor and limit, not business
authorization or effects.

### Conditional assertions

`if`, `then`, and `else` follow the [Draft 2020-12 Core conditional
applicators](https://json-schema.org/draft/2020-12/json-schema-core#section-10.2.2).
An adjacent `if` selects `then` when its subschema succeeds and `else`
when it has an ordinary nonmatch. Only the chosen branch, if present,
can make the enclosing schema fail. A branchless if and orphan then/else
have no assertion effect. Selection is independent of serialized member
order and cannot cross allOf, reference or other subschema object borders.

The strict Wood preflight policy still checks every provided conditional
subschema, including inactive branches and otherwise ignored orphan
keywords. A resource/invalid/unsupported failure is never a Boolean
nonmatch: evaluating a selected branch or needed condition propagates
such failures, not a fallback to another branch. No condition nonmatch
appears as the assertion diagnostic; the selected branch's actual
schema/instance paths are retained. The current implementation outputs
no annotations and has no unevaluated vocabulary support.

All 30 raw vectors from the pinned [if-then-else.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/if-then-else.json)
are now represented: 18 in the conditional test and 12 using the exact
exclusiveMaximum keyword in the exclusive bounds test. The earlier 12
equivalent predicate controls remain as regression evidence. An additional 31 Wood
controls cover presence checks, exact numeric equality, nested/object
conditions, reference/sibling isolation and resource limits. The optional
`python3 scripts/check-jsonschema-conditional.py` compares all 61 literal
cases with the pinned exact-number reference implementation. The portable
tool example chooses window arguments or search arguments without
coupling representation to invocation or permission.

### Encoded-content annotations (not payload validation)

`contentMediaType`, `contentEncoding` and `contentSchema` follow [Draft
2020-12 Validation §8](https://json-schema.org/draft/2020-12/json-schema-validation#section-8).
They describe string-carried content but impose no assertions on its
encoding or decoded contents. The authoring layer provides
`Schema.with_content_media_type`, `Schema.with_content_encoding`, and
`Schema.with_content_schema`. Their wire values remain in the raw schema;
the validator does not produce a separate annotation collection.

The strict Wood schema preflight requires string-valued encoding and media
type names and a valid supported-subset schema for contentSchema, even in
an unused position or without adjacent contentMediaType. It still does not
decode Base64, parse embedded JSON, attempt media sniffing, resolve external
content, or apply contentSchema either to the wire instance or to a payload.
An absent adjacent contentMediaType does not make contentSchema an
assertion. Ordinary sibling assertions (e.g. type and minLength) continue
to constrain the outer instance. Unknown encoding/media names are not
interpreted or rejected merely for being unknown.

The optional `python3 scripts/check-jsonschema-content.py` compares 45
literal cases using jsonschema 4.26.0, including all 18 pinned modern
official vectors in
[content.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/content.json)
and 27 Wood controls. Some intentionally invalid Base64 and embedded JSON
pass the structural schema. This is correct annotation-only semantics,
**not a claim that their payloads are valid or safe**. Applications that
need content validation must explicitly admit, decode and validate
with their own bounded resources. The portable fixture demonstrates this
distinction using the typed authoring helpers and the public validator.

### Why general regular-expression assertions remain unsupported

The pinned Blood 0.0.30 release
([source revision c28f09053](https://github.com/anomalyco/blood/tree/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex))
contains an official pure Blood regex package with no caps/FFI, but
its available recognition grammars are not an ECMAScript Unicode regex
dialect. The [package declaration](https://raw.githubusercontent.com/anomalyco/blood/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/package.blood)
and [README](https://raw.githubusercontent.com/anomalyco/blood/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/README.md)
are pinned upstream evidence. In particular:

- [match.blood lines 182–218](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/match.blood#L182-L218)
  provides Default/POSIX BRE/POSIX ERE modes, not ECMA.
- [parse.blood lines 75–97](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/parse.blood#L75-L97)
  documents Unicode digit/word/whitespace classes, LF-only dot and
  unsupported backreferences/positive lookahead in the default engine.
  [engine/parse_tree.blood lines 795–818](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/engine/parse_tree.blood#L795-L818)
  shows that the PCRE backend allows dollar anchoring before one final
  newline; ECMAScript without multiline mode does not.
- CompileOptions.max_ops limits AST/instruction **size**, not caller-owned
  shared search work. The PCRE backend uses independent fixed per-attempt
  and search-wide ceilings
  ([pcre.blood lines 7–54](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/pcre.blood#L7-L54)).
  Use of a non-fallible matcher may conflate exhausted search with absence
  of match; the fallible PCRE API surfaces that failure
  ([pcre.blood lines 657–696](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/regex/pcre.blood#L657-L696)).

The optional `node scripts/check-jsonschema-regex-reference.mjs` checks
20 independent ECMAScript /u recognition/syntax controls: dot excludes CR,
LS and PS yet matches an astral scalar; ECMAScript digit and word classes
are ASCII; whitespace excludes NEL and includes BOM; terminal dollar
does not match before newline without multiline; class ampersands remain
literal; lookahead/backreferences and Unicode property escapes have their
specified behavior. These are JavaScript reference observations and
upstream source analysis, not compiled Blood matching evidence.

Do not substitute Default, POSIX or PCRE recognition for arbitrary
`pattern` or `patternProperties`. The latter would additionally need
all simultaneously matching subschemas and correct interaction with
`additionalProperties`. The later bounded sequence pattern section
defines a deliberately limited recognition implementation. The
subsequent pattern-selected property section applies the same subset
to patternProperties. Other regex constructs remain Unsupported at
preflight, including within non-asserting contentSchema.

### Object member names

`propertyNames` follows [Draft 2020-12 Core §10.3.2.4](https://json-schema.org/draft/2020-12/json-schema-core#section-10.3.2.4).
Its subschema is applied to every decoded member name as a string,
independently of the member's data. Empty objects and nonobject instances
satisfy this keyword. It does not mark properties as evaluated, interfere
with `properties` or change `additionalProperties`. The public
`Schema.with_property_names` authoring helper retains its nested schema.

All names are the admitted Unicode strings, without normalization,
case folding or string-to-number coercion. The existing scalar-count
semantics for minLength/maxLength apply to keys too. A name failure's
instance path locates its member using an escaped JSON Pointer
(e.g. /~0~1 for the name ~/); the actual nested schema path and violated
keyword distinguish name validation from ordinary member-value validation.
Duplicate names remain invalid at DOM admission. The shared budget
charges each name copy and every nested evaluation; recursive/reference
and work-limit failures propagate rather than becoming nonmatches.

The optional `python3 scripts/check-jsonschema-property-names.py` compares
62 exact reference cases (20 unmodified supported cases from the pinned
[propertyNames.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/propertyNames.json),
42 additional Wood controls). The three official pattern examples were
excluded from that suite and are now checked separately by the bounded
sequence pattern assertion below. No format assertion or normalization is
introduced. The portable fixture validates a dictionary's key length
through the public builder including Unicode and escaped diagnostic paths.

### Exact exclusive decimal boundaries

Numeric `exclusiveMinimum` and `exclusiveMaximum` follow [Draft 2020-12
Validation §6.2.3 and §6.2.5](https://json-schema.org/draft/2020-12/json-schema-validation#section-6.2).
They measure strict greater-than and less-than, respectively, and use the
same exact decimal comparisons and shared work budget as inclusive bounds.
Nonnumeric instances are unaffected unless other constraints apply. All
bound values must be numbers even in inactive branches; the obsolete
Draft 3/4 boolean exclusivity syntax is rejected. Adjacent inclusive and
exclusive assertions are independently enforced: neither overrides the
other. Signed zero and equivalent decimal/exponent spellings compare by
mathematical value, not their lexical representation.

The new optional `python3 scripts/check-jsonschema-exclusive.py` checks 88
literal goldens with pinned exact-number jsonschema 4.26.0, including
all 10 modern exclusive vectors from
[minimum.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/minimum.json)
and [maximum.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/maximum.json),
12 exact conditional vectors, 19 inclusive regression vectors and 47
Wood-specific exact-number, combined assertion and nonnumeric controls.
No rounded floating-point oracle or legacy boolean semantics are used.
The portable tool fixture uses an open temperature interval and an
exclusive u64-sized budget ceiling and checks both diagnostic paths.

### Exact decimal multiples

`multipleOf` follows [Draft 2020-12 Validation §6.2.1](https://json-schema.org/draft/2020-12/json-schema-validation#section-6.2.1).
Admission requires a strictly positive number, rejecting all zero and
negative spellings and nonnumeric values even in unvisited branches.
Nonnumeric instances are unaffected; signed zero is a multiple of every
positive divisor. No f64 quotient or approximate tolerance is used.

The existing normalized decimal representation stores coefficient digits and
a power of ten. For nonzero `A*10^p` and positive `B*10^q` without trailing
coefficient zeroes, `p < q` means the ratio cannot be integral. Otherwise
cancel factors of 2 and 5 from B up to the exponent difference (the GCD
with the available power of ten), then check A modulo the reduced
coefficient with decimal long division. Each digit needs at most nine
subtractions; intermediate coefficient/remainder storage is bounded by
the admitted digits, never by the exponent magnitude. Each scan, division
and subtraction consumes the shared work budget. Resource exhaustion
remains `Limit`, including under `not`; it is never treated as an
ordinary mismatch. The existing 4096-byte number and absolute exponent
1,000,000 admission bounds remain unchanged.

The optional dev check `python3 scripts/check-jsonschema-multipleof.py`
compares 101 literal goldens using Python Fraction from raw decimal tokens,
including the official bignum 3e20/1e20 multiple-of-3 control, exact decimals,
large coefficients and extreme exponents. It needs no third-party
dependency. The portable tool fixture checks exact increments, bignum
multiples and a limit error through the same validator.

Numerical equality, integer classification and bounds compare exact decimal
coefficient/exponent forms (including negative zero and integral exponents),
never f64 or bounded native integers. Object equality ignores member order;
arrays preserve order and booleans are not numbers. There are explicit
resource restrictions: DOM depth at most 64, number lexeme at most 4096 bytes,
absolute exponent at most 1,000,000, and a caller-provided shared work budget
across admission, preflight and instance checks. Work units account for DOM
visits, string/number lengths and linear object lookup/comparison; they are
not exact CPU time or an allocator limit. Expired budgets return `Limit`,
not a false mismatch. An exact decimal exponent beyond the bound cannot be
validated by this subset. Consumers still own raw input byte limits and
strict UTF-8/Unicode admission, which should precede DOM creation.

Independent examples validate a nested agent-tool parameter schema and the
actual derived `examples/service-window` request/output shape, including its
u64 bound. Structural acceptance does **not** establish service-specific
cross-field invariants (e.g. offset ≤ total), nor does discovery or validation
authorize a call. The service continues to use its own typed decode and
business validation. Further examples intersect the actual Service Window
input schema with a narrower bound using allOf and select disjoint tool
inputs with oneOf. Local-reference examples reuse actual operation input/output
schemas within a caller-owned envelope and one nested filter schema in two
tool fields. No network, external resource loading, default application,
provider restrictions, or implicit service validation are introduced.

## Verification

Blood 0.0.30: 46 current scoped native tests across `pkg/jsonschema`
and `examples/jsonschema-wasm`, check and lint (0 findings). The current
`wasm32-unknown-unknown` tool smoke returned 1 through Wasmtime 52.0.1
and Node WebAssembly with no host imports. The separate Service Window
example also has native and freestanding validation fixtures.
The optional development-only `python3 scripts/check-jsonschema-applicators.py`
checks 33 literal Blood golden cases against the pinned independent
`jsonschema==4.26.0` Draft 2020-12 validator; no dependency is required by
Wood's Blood packages or ordinary builds. The companion
`python3 scripts/check-jsonschema-references.py` checks 30 root-definition,
reference and numeric goldens with Python's unbounded integer and exact
Decimal representations (only adapting the reference type check for integral
Decimals). This includes raw bignum boundary values from the official [JSON
Schema Test Suite revision 8f7e745](https://github.com/json-schema-org/JSON-Schema-Test-Suite/tree/8f7e745),
numeric const/enum semantic equality and differing high-precision values.
No JavaScript number oracle or float rounding is used.

The exported scalar `wood_jsonschema_smoke` builds and edits a schema
while retaining an oversized integer lexeme and explicit null, then
compares independently expected JSON and returns 1 on success. This proves
portable compiled execution in the tested host; it is not a claim of
browser integration or full JSON Schema validation.

For callers that must admit an instance before dynamically discovering a
schema, AdmittedInstance preserves the owned JSON value and remaining
budget in private fields. admit_instance followed by validate_admitted
uses the same instance/schema admission and evaluator, while ordinary
validate retains schema-first error precedence. This is structural only.

### API metadata and format annotations

Draft 2020-12 [Validation §7.2 and §9](https://json-schema.org/draft/2020-12/json-schema-validation)
distinguishes the default format-annotation vocabulary from optional format
assertions. Wood accepts string `format` (including unknown or custom names)
and boolean `deprecated`, `readOnly` and `writeOnly` during structural
preflight. They do not change the instance validity result. Unknown keyword
names still fail closed. Malformed annotation types fail even in an
unselected branch.

A string annotated as `date-time` is not automatically checked as an RFC3339
timestamp, and `readOnly`/`writeOnly` never authorize, deny or redact data.
No annotation collection, coercion, defaults, warnings, format checker,
external callback or policy processing is introduced. Applications must
enforce those separately. There is no format-assertion dialect support.

Use `Schema.with_format`, `with_title`, `with_comment`, `with_deprecated`,
`with_read_only` and `with_write_only` for typed authoring; no second metadata
representation is introduced. These immutable-style edits preserve other
document members and explicit `false`. `Schema.from_type<T>()` still uses the
pinned compiler's native `std.JsonSchema` emitter; authoring enriches only the
resulting wire schema.

Reference: Wode revision [52f5cf4 resource date-time contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/resource/schema/JsonDateTimeSchema.ts)
exports date-time metadata separately from its Zod runtime validation, as
demonstrated by [wire contract tests](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/resource/schema/wire-contract.test.ts).
This is metadata compatibility, not Wode date-time validation parity.

### Typed assertion and applicator authoring

Typed helpers now cover the bounded validator's remaining common assertion
and applicator shapes:

- `with_min_length` / `with_max_length`, `with_min_items` / `with_max_items`,
  `with_min_properties` / `with_max_properties`, `with_min_contains` /
  `with_max_contains`, and `with_unique_items`.
- `with_minimum`, `with_maximum`, `with_exclusive_minimum`,
  `with_exclusive_maximum`, and `with_multiple_of`.
- `with_not`, `with_if`, `with_then`, `with_else`,
  `with_dependent_required`, and `with_dependent_schema`.

For example, an explicitly required response-size field with the numeric
limits from Wode's [Redis service config at 52f5cf4](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/redis/config.ts)
can be authored without raw JSON objects:

```blood
let bytes = Schema.with_minimum(Schema.typed(.Integer), std.json.Number { text: "1" })?
let bytes = Schema.with_maximum(move bytes, std.json.Number { text: "67108864" })?
let config = Schema.with_property(Schema.typed(.Object), "maxResponseBytes", move bytes)?
let config = Schema.with_required(move config, ["maxResponseBytes"])?
```

Only the numeric bounds correspond to the upstream contract. Wode's optional
flag, default, string-to-number coercion and its actual service policy are
not reproduced by this demonstration.

Cardinality helpers take a native `u64` (including zero); callers needing
larger exact mathematical integers may use `with_keyword` on number values.
Exact numeric bounds accept the pinned standard library's
`std.json.Number`. This preserves original decimal or exponent text without
a floating-point conversion. Ordinary finite floating-point inputs may use
`wood.json.number_from_f64`, which returns `None` for non-finite values.
`with_multiple_of` rejects invalid JSON number syntax and nonpositive
divisors without expanding the exponent; validator-specific work and
numeric admission limits still apply during later validation.

The distinct-name check is shared with `with_required`. Updating a
dependency replaces the selected trigger but preserves other trigger entries.
An empty dependent-required list is allowed. Contradictory constraints
are valid schema documents, even if they cannot match any instance of the
relevant type. A conditional branch without `if`, and contains bounds
without `contains`, remain valid but inert as defined by Draft 2020-12
[Core §10.2](https://json-schema.org/draft/2020-12/json-schema-core)
and [Validation §6](https://json-schema.org/draft/2020-12/json-schema-validation).
No new evaluator semantics, hidden defaults, provider restrictions or
duplicate typed metadata store are introduced.


The schema-only differential test uses pinned jsonschema 4.26.0's
`Draft202012Validator.check_schema` for 15 well-formed and 18 malformed
schema shapes. This checks their shared meta-schema admission behavior;
Wood-specific unknown-vocabulary rejection, local pointer target
resolution, exact diagnostic paths, empty-enum rejection and work limits
remain separate tests. It does not claim full compatibility with the
meta-schema or exercise a provider's execution policy.

The distinction between schema inspection and instance execution is
motivated by Wode's input/output schema exports
([service contract example at 52f5cf4](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/apollo/ApolloServiceContract.ts));
the native Blood `std.JsonSchema` output contract is still the source of
derived schema metadata. Wood's existing typed service discovery tests
exercise this explicit admission without adding a new runtime policy.


### Reuse a prepared structural schema

For repeated validation of a stable service contract, tool argument schema
or configuration schema, `prepare_schema(move schema, work_limit)` performs
the existing complete schema admission once and returns a privately owned
`PreparedSchema`. Use `validate_prepared(prepared, instance, work_limit)`
for a fresh instance, or `validate_prepared_admitted(prepared, admitted)`
after independent instance admission. These functions borrow the immutable
preparation receipt; it is reusable across independent calls.

```blood
let prepared = wood.jsonschema.prepare_schema(move schema, 100000u64)?
wood.jsonschema.validate_prepared(prepared, first, 100000u64)?
wood.jsonschema.validate_prepared(prepared, second, 100000u64)?
```

A prepared call avoids repeating the schema DOM admission and structural
preflight; it does not cache the instance, build a compiled evaluation graph,
index references or change the supported vocabulary. The evaluation phase
still resolves references and obeys the same depth, exact-number and work
limits. There are no automatic/global caches or service policy side effects.
This mirrors the motivation for reusing schema metadata in
[Wode's toJsonSchema exporter at 52f5cf4](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/schema/toJsonSchema.ts),
not Wode/Zod's validation implementation.

Conservative budget policy: preparation records the exact logical admission
work consumed. Each validation charges that measured work again against the
call's aggregate budget even though the physical rescan is omitted.
Consequently, a schema prepared with a large limit does not force acceptance
under a smaller per-call budget. `PreparedSchema.admission_work()` reports
those work units, never wall time or memory. A failed validation does not
modify the prepared receipt or change later calls. Ordinary and prepared
paths share the same evaluator and mismatch mapping. Staged validation
charges the schema against the admitted instance's remaining budget.

`PreparedSchema.into_schema(move prepared)` consumes the receipt and gives
back the schema for editing; a modified document must be prepared again.
No borrowed mutable DOM or externally constructible receipt is provided.
Preparation is descriptive/structural only, not proof that any particular
instance matches, that a typed decoder will accept it, or that a service is
authorized to execute. Native and portable tests exercise repeated calls,
precise mismatch paths, minimum sufficient aggregate work parity, malformed
instance admission and cyclic reference limits. Independent jsonschema
4.26.0 compares the semantic fixtures without enabling format assertions
or allowing external retrieval. No performance speedup is claimed absent
cold/warm measurement.

Exact normalization and comparison now use the shared bounded
`wood.json.Decimal` primitive (see [JSON foundation](json.md#exact-decimal-comparison)).
This does not change the validator's existing logical work charges,
number syntax admission or diagnostic policy. The decimal parser also
checks syntax independently for direct public consumers.


The exact bounded `multipleOf` coefficient algorithm is now reused from
`wood.json.Decimal.is_multiple_of`, with the same mutable aggregate
validation work budget and positive divisor preflight. A numeric
non-match and a resource-limit failure remain distinct. This is an
implementation boundary extraction, not additional dialect semantics.

### Nested definitions, single document root

`$defs` is an inert map of schemas and may now occur at any already
supported schema location, including inside a property, applicator branch,
`contentSchema`, or another definition. This enables composition of
nested schema documents authored with `Schema.with_definition`.
An explicit reference such as `#/$defs/outer/$defs/inner` selects the
nested definition. Empty, escaped and Unicode definition names follow the
same existing JSON Pointer decoding policy.

This does **not** introduce resource loading, lexical definition-name
lookup, local resource scopes or URI base resolution. In the absence of
supported resource identifiers, each fragment pointer starts from the
same document root: a reference to `#/$defs/A` always selects the root's
definition A, even when a nearer nested definition shares that name.
References needing the nested definition must use its full root-relative
path. Nested `$schema`, `$id`, dynamic anchors/references, external references and
pointers into arbitrary literal data remain unsupported.

The same schema preflight, root-relative resolver, combined recursion
depth and aggregate work limits apply; no index, new scope or separate
resolver is introduced. This covers the pinned JSON Schema Test Suite
[ref.json revision 8f7e745](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/ref.json)
“empty tokens in $ref json-pointer” pair with nested empty definition
names. Independent jsonschema 4.26.0 reference tests check those two
official vectors and 20 Wood controls, including inert definitions,
shadowed names, root-only reference semantics, recursion, exact numbers
and escaped paths. Unsupported resources, missing targets, malformed
nested maps and shared depth/work failures are separate Wood tests.


### Static named anchors, single document resource

Draft 2020-12 [Core §8.2.2](https://json-schema.org/draft/2020-12/json-schema-core#section-8.2.2)
allows location-independent plain-name fragments. A schema object may declare
`"$anchor":"amount"`; a local `"$ref":"#amount"` identifies that schema
regardless of its admitted document location. Use
`Schema.with_anchor(move schema, "amount")` to author a declaration
without raw JSON manipulation. Names follow the 2020-12 ASCII grammar:
start with letter or underscore; remaining characters may also include
digits, hyphens and periods. A name alone creates neither a resource ID
nor a dynamic scope. Identifiers, namespaces of external documents,
`$id`, nested dialect declarations, `$dynamicAnchor`, `$dynamicRef`
and external references remain unsupported.

The implementation searches only recognized schema-valued positions
in the single admitted document, never arbitrary literal values under
`default`, `const` or `enum`. It does not evaluate references while
searching. Percent decoding of a valid URI fragment happens before deciding
between an anchor name and a JSON Pointer. A named anchor lookup is
translated to its canonical root-relative JSON Pointer and uses the
existing resolver/evaluator, so mismatch paths identify the actual target
location and not the anchor spelling.

Every anchor declaration, even unreferenced, is checked for duplicate
names in the single resource (undefined by the standard, rejected by
Wood). A missing or malformed plain-name target is invalid schema.
All scan paths and local fragments are bounded to 4096 bytes, names to
4095 bytes (including room for the fragment marker), and resolved pointer
tokens to 64. Every candidate search, comparison, escaped path
construction and token resolution spends the existing shared work budget.
The temporary search stack counts from the caller's evaluation depth;
it unwinds before evaluating the target and retains the original combined
depth bound. Anchor-free documents do not run the named-anchor scan.
The current implementation deliberately has no persistent anchor index;
multiple named references/declarations may rescan the schema and exhaust
work for large documents. No performance claim is made.

Independent jsonschema 4.26.0 fixtures include the two pinned official
[anchor.json revision 8f7e745](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/anchor.json)
“Location-independent identifier” vectors and 20 Wood controls without
external retrieval. Encoded anchor spelling, duplicate ambiguity,
malformed names, unsupported scopes, work exhaustion and recursive
references are separate Wood controls. This is intentionally limited to
static same-document anchors, not the general JSON Schema resource
resolution model.


### Local unevaluated array items (explicit subset)

Draft 2020-12 [Core §11.2](https://json-schema.org/draft/2020-12/json-schema-core#section-11.2)
defines `unevaluatedItems` as applying a schema to elements not covered by
other successful array applicators. Wood now supports the local coverage
case: adjacent `prefixItems` covers its existing prefix, explicit `items`
covers all remaining indices, and adjacent `contains` covers its matching
children, even with `minContains:0`. An unevaluated element is checked
against the `unevaluatedItems` subschema. Non-array instances are unaffected.
Use `Schema.with_unevaluated_items(move schema, nested)` to author it.

For example:

```json
{
  "prefixItems": [true],
  "contains": {"type": "string"},
  "unevaluatedItems": false
}
```

This admits `[1,"foo","bar"]`: the first index is covered by the prefix,
and both strings by contains. It rejects `[1,2,"foo"]`, since index 1
matches neither local applicator. The keyword runs after ordinary sibling
assertions, independent of object member order. Successful negation
(`not`) contributes no evaluated-index annotations.

The bounded validator **rejects** `unevaluatedItems` when adjacent to
`if`, `then`, `else`, `$ref` or
`dependentSchemas`. Those same-instance cross-schema combinations need
annotation collection that Wood does not implement. This conservative
restriction applies even when a particular combination would be harmless.
Local `unevaluatedProperties` is covered separately below. This is not general annotation
processing and does not expose evaluated-index output. Schema-location
pointers and static anchor search can identify a supported
`unevaluatedItems` subschema using the existing root-only resource model.

The ordinary contains assertion may stop once the required count is
established. To determine remaining-index coverage, the local evaluator
may re-evaluate its subschema on the uncovered tail; no unbounded
annotation set is allocated. Each lookup, remaining index, path and
nested evaluation uses the existing aggregate work and depth bounds.
Resource/unsupported errors are never interpreted as normal nonmatches.
There is no repeated work for schemas without the keyword.

Independent jsonschema 4.26.0 comparison covers 20 pinned raw vectors
from [unevaluatedItems.json at 8f7e745](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/unevaluatedItems.json)
and 17 Wood controls, including contains counts, keyword order, nested
instance locations and pointer/anchor targets. Cross-applicator refusal,
malformed/unvisited subschemas, canonical diagnostics and Limit under
recursive contains are separate Wood tests. No external resource retrieval
or generic annotation engine is introduced.


### Local unevaluated object properties (explicit subset)

Draft 2020-12 [Core §11.3](https://json-schema.org/draft/2020-12/json-schema-core#section-11.3)
defines `unevaluatedProperties` as applying a schema to object member
values not covered by other successful applicators. Wood supports the
local same-schema case: adjacent `properties` covers each existing
member whose decoded name appears in that map, and explicit
`additionalProperties` covers all otherwise unhandled local members.
The remaining members are checked against the `unevaluatedProperties`
subschema after all ordinary sibling assertions succeed, independent of
keyword order. Non-object instances are unaffected. `required`,
`dependentRequired`, `propertyNames` and successful negation do not
contribute evaluated-member coverage.

For example, the following allows a known `id` and requires string
values for additional members:

```json
{
  "properties": {"id": {"type": "integer"}},
  "unevaluatedProperties": {"type": "string"}
}
```

Use `Schema.with_unevaluated_properties(move schema, nested)` for
typed authoring. Instance and schema diagnostic paths continue to identify
the actual remaining member and its subschema. Local pointer resolution
and static anchor search recognize the keyword's subschema.
The implementation uses the shared schema budget and recursion depth,
charges name lookups and escaped-path construction, and allocates no
global evaluated-member set.

The same conservative restriction as unevaluatedItems applies:
adjacent `if`, `then`, `else`,
`$ref` or `dependentSchemas` combined with
`unevaluatedProperties` fails preflight as Unsupported. Pattern-based
coverage remains unsupported because `patternProperties` is not admitted.
These restrictions apply even when specific combinations would be harmless.
Separate nested local schemas may still use their own supported coverage;
they do not see annotations from cousins, outer schema objects, or
evaluations at other instance locations. Successful adjacent allOf
conjunctions are supported as described below. This is not general
annotation collection, and it never loads external resources.

Independent jsonschema 4.26.0 comparison covers 37 pinned raw vectors from
[unevaluatedProperties.json at 8f7e745](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/unevaluatedProperties.json)
and 19 Wood controls, including adjacency, cousin/uncle isolation,
finite recursive refs, member-name assertions, escaped diagnostic paths,
pointer/anchor targets and non-object instances, with zero external
retrieval. Cross-applicator refusal, malformed subschema, unsupported
patternProperties, work exhaustion and prepared-schema reuse are tested
separately. No unsupported combination is silently accepted as if these
were complete Draft 2020-12 annotation semantics.


### Successful conjunction coverage

The bounded unevaluatedItems/unevaluatedProperties subset additionally
supports evaluated coverage from adjacent successful `allOf`
conjunctions. All ordinary sibling assertions, including every allOf
branch, must succeed before checking any remaining index/member. The
conjunction contributes the union of coverage from its successful
branches, recursively through nested allOf at the same instance location.

For array elements, each branch may contribute its local `prefixItems`,
`items`, matching `contains` children, and successful
`unevaluatedItems`. For object members, each branch contributes local
`properties`, explicit `additionalProperties`, and successful
`unevaluatedProperties`. A successful branch containing the relevant
unevaluated keyword covers its still-uncovered elements alongside its
ordinary coverage. Boolean `true` contributes no coverage; a failing branch
makes allOf fail normally. Negation annotations remain discarded and
child-instance evaluation does not mark an enclosing index/member.

Preflight rejects `if`, `then`, `else`, `$ref` and
`dependentSchemas` along the same-instance branch coverage path, including
nested conjunction/disjunction branches. The same keywords can still occur in a
separate child-instance schema, or within negation where their annotations
are ignored, subject to ordinary validator limits. Regex, patternProperties,
dynamic/resource scopes, and external loading remain unsupported.
This is not a general annotation collection engine.

No persistent set or index is constructed: after direct local coverage,
remaining indices/members query the successful adjacent conjunctions
recursively, including re-evaluating relevant contains candidates.
Every branch, key lookup, escaped path and nested validation spends the
same shared work budget and obeys existing depth limits. Resource errors
are never treated as nonmatches. Branch-free local documents retain their
existing preflight lookup order and logical evaluation work. Nested branch
coverage includes bounded lookups for supported disjunctions.
No performance claim is made; large conjunctive schemas can exhaust work.

Independent jsonschema 4.26.0 comparison covers 26 exact raw official
vectors from pinned [unevaluatedItems.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/unevaluatedItems.json)
(10) and [unevaluatedProperties.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/unevaluatedProperties.json)
(16), plus 14 Wood controls. The cases include nested tuple/property
coverage, multiple contains, additional/unevaluated branches, boolean
branches, failed inner constraints and isolated child-instance locations.
Unsupported same-instance combinations, canonical diagnostics and failure
under bounded recursive contains are separate Wood controls.


### Successful disjunction coverage

The same bounded subset now supports adjacent `anyOf` and `oneOf`
with `unevaluatedItems` and `unevaluatedProperties`, including nested
conjunction/disjunction combinations. `anyOf` contributes coverage
from each successful branch (not only the first match used by ordinary
Boolean validation); `oneOf` contributes coverage from its exactly one
successful branch. A failed branch contributes no annotations, even
if it matched a particular property or prefix item before failing
another assertion.

After the ordinary sibling assertions succeed, each still-uncovered
member/index may inspect adjacent branches. `allOf` already proved
every branch successful. `anyOf` and `oneOf` candidates are rechecked
against the **whole same instance**, then only successful candidates
can contribute local/nested coverage. The search may stop when the
requested member/index is known covered; it does not expose a full
annotation collection. A successful oneOf assertion establishes exactly
one match, so once that branch is identified, other branches cannot
contribute. AllOf, anyOf and oneOf coverage union follows the same
instance-location isolation and negation discard rules as before.

The same shared budget and recursion bound charge every candidate
recheck, key lookup, branch traversal and diagnostic path. A Resource
Limit is an error rather than a failed candidate; it cannot be used to
turn unvisited annotations into ordinary nonmatches. A large schema may
exhaust the work budget because this deliberately avoids a persistent
annotation graph or cache. Documents without adjacent branch coverage
skip these rechecks. No performance improvement is claimed.

Same-instance `$ref`, `if`/`then`/`else` and `dependentSchemas`
remain unsupported in the coverage graph; preflight identifies the
actual incompatible nested keyword. Child-instance schemas and
negation remain separate. Pattern-based evaluation, resource/dynamic
resolution and external retrieval remain unsupported.

Independent jsonschema 4.26.0 oracle covers 15 modern pinned official
vectors (9 items, 6 properties) from the same 8f7e745
unevaluated suites above, plus 24 Wood controls for multiple successes,
failed-branch discard, order reversal, oneOf exclusivity, nested
conjunction/disjunction, and child-instance isolation. Native tests
add exact diagnostic paths and fail-closed budget exhaustion in a
disjunction branch that ordinary validation initially short-circuited.


### Conditional coverage

Adjacent `if`/`then`/`else` now contribute to the same bounded
unevaluated coverage search. A successful predicate contributes its
annotations and selects then; a failing predicate contributes no
annotations and selects else. The selected branch, if present, has
already passed ordinary sibling assertions. The unselected branch is
never queried for annotations. A branchless if has no ordinary
assertion effect but its successful annotations are available when an
unevaluated coverage search needs them. Without adjacent if, then and
else have no coverage effect.

Conditional groups may be nested in successful allOf/anyOf/oneOf
groups and vice versa, at the same instance location. Each needed
predicate is rechecked against the whole instance with the existing
depth limit and shared aggregate work budget; errors (including
Limit) propagate instead of selecting else or fabricating nonmatches.
This does not execute user code and exposes no general annotation
graph. Same-instance references and dependentSchemas remain
unsupported in the coverage graph. Preflight conservatively rejects
those keywords in either potentially applicable conditional branch;
inert standalone then/else are not coverage branches. Child-instance
schemas still use ordinary assertion semantics. Pattern-based
coverage and external resources are not supported.

Independent jsonschema 4.26.0 comparison covers 30 modern raw pinned
JSON Schema Test Suite 8f7e745 vectors (18 items, 12 properties)
from the unevaluated suites above and 16 Wood controls. The controls
exercise failed predicate discard, unselected branches, inert
then/else, nested conditionals/disjunctions, child-instance and
negation isolation. Legacy tuple syntax, patternProperties and
adjacent reference cases are excluded from the supported subset.
Native tests also cover refusal locations, canonical escaped paths
and a branchless recursive predicate that exhausts the shared limit.



### Triggered dependent-schema coverage

Adjacent `dependentSchemas` now contributes property coverage from
every triggered successful branch. A trigger is selected by the
presence of its member, including null, false, zero or the empty
string. The trigger itself is not marked evaluated by the declaration;
only the branch's annotations count. All selected branches must
already have passed their ordinary dependent-schema assertions
against the entire same object. Unselected branches contribute no
annotations, and `dependentRequired` never marks a member evaluated.

The bounded coverage traversal can recurse through nested
dependentSchemas and previously admitted allOf/anyOf/oneOf and
conditional groups. Child-instance and negation isolation remain.
Dependency assertions do not apply to arrays or other non-objects,
so they never contribute item coverage. The ordinary structural
preflight still validates all branches. The coverage preflight
conservatively checks potentially applicable dependent branches for
unsupported same-instance references even when a trigger is absent
or the instance will not be an object. No external resources,
dynamic resource scopes, regex evaluation or general annotation
collection are introduced.

Each map lookup, trigger presence check, escaped path construction,
branch traversal and nested predicate recheck spends existing shared
work with the same coverage depth bounds. Errors propagate and
cannot be converted to missing annotations. Large dependency maps
can exhaust the budget, especially when many members need a
coverage search; no performance improvement is claimed.

Independent jsonschema 4.26.0 comparison covers all five relevant
modern raw JSON Schema Test Suite 8f7e745
unevaluatedProperties vectors plus 24 Wood controls: trigger
presence, multiple and nested triggers, non-object applicability,
branch failures, nested conditions, disjunctions, child/negation
isolation and dependentRequired non-annotation. Native tests
add escaped diagnostics, same-instance reference refusal and a
recursive branchless conditional in a triggered dependency that
exhausts the shared limit during coverage.


### Same-document reference coverage

Local static `$ref` now contributes item and property coverage from
its successful target at the same instance location. This reuses the
existing root-only reference syntax: empty root fragment, escaped
JSON Pointer fragments, percent-decoded names and static named
anchors. References compose with previously admitted conjunction,
disjunction, conditional and triggered dependent-schema branches.
Failed branches, child-instance annotations and negated annotations
remain isolated. No new URI resolution mechanism is introduced.

There is one borrowed schema-target resolver shared by ordinary
reference preflight, assertions and annotation coverage. It traverses
only admitted schema locations, returning a view of the original
target rather than cloning a subtree or constructing a second DOM.
Anchors are converted to canonical root-relative pointers using the
existing bounded search. Each reference pointer step retains its
previous logical recursion depth charge and work cost, even though
pointer traversal now unwinds before the target is evaluated. The
coverage caller passes that accumulated depth into nested searches.
Canonical schema paths are preserved for target failures.

Ordinary preflight validates all admitted schema locations and
reference targets, but neither ordinary nor coverage preflight
recursively follows the reference graph. This permits finite
child-instance recursive schemas. Ordinary assertion evaluation and
coverage searches enforce the existing depth and aggregate work
bounds; nonterminating reference cycles fail with Limit instead of
inventing coverage or a normal nonmatch. Coverage may resolve the
same target repeatedly for individual members or indices; no
persistent reference/annotation cache or performance claim is made.

External and relative resources, nested resource identifiers,
dynamic references/anchors, unsupported schema vocabularies and
general regex matching beyond the later sequence subset remain explicitly unsupported. No external resolution
or retrieval is performed.

Independent jsonschema 4.26.0 comparison covers 19 modern static
reference vectors (4 items, 15 properties) from the pinned
8f7e745 suites plus 22 Wood controls. The original seven
child-instance recursive root reference vectors remain in the
existing property suite. The advanced official nested-reference
case containing unsupported patternProperties is excluded in its
entirety (not counted as coverage). Controls include local pointer
chains, named anchors, escaped and percent-decoded names, root
references at child locations, successful and failed branches,
scope isolation and sibling assertion errors. Native tests also
inspect logical resolver depth, canonical paths and fail-closed
cycles, including a cycle encountered only through a referenced
target's branchless conditional annotation search.


### Single-document absolute resource identifier

A root `$id` can now name the schema document supplied to the
validator. The supported subset accepts an absolute ASCII URI in
the pinned standard parser's syntax, without a nonempty fragment.
An optional empty fragment is ignored for identity comparison.
Relative identifiers remain Unsupported because the caller does not
supply a retrieval/base URI. Nested identifiers remain Unsupported
because they would establish additional resources.

Ordinary fragment references remain available. A reference with an
absolute resource component is admitted only when that component
equals the authored root identifier exactly (excluding the optional
empty fragment). A bare matching URI names the root; a following
fragment uses the existing local pointer/static-anchor parser.
An absolute reference is not matched merely because it starts with
the identifier. No case folding, percent normalization, dot-segment
removal, URI aliasing, retrieval, relative resolution, dynamic
resource scope or external registry is performed. The same rule
applies to assertions and annotation coverage. A URI is an identity
string here, never a network or filesystem target, including file:
and non-HTTP schemes.

Root identifier syntax uses pinned Blood's
[std.url.parse_view](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/std/url/parse.blood),
a zero-allocation RFC3986 slice parser, not WHATWG parse/resolve.
Explicit ASCII and path/query percent/component checks keep the
admitted representation strict; the standard parser checks the
scheme and authority. The accepted shape is a syntactic subset,
not scheme-specific URI validation or general IRI support.
Identifier/reference text is limited to 4096 bytes. The shared
budget charges bounded parser input passes, component validation,
identifier copies, exact resource comparison, and all existing
reference target traversal work; no separate allowance is introduced.
The direct and coverage reference recursion limits are unchanged.

Independent jsonschema 4.26.0 covers 24 exact pinned modern official
vectors from
[id.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/id.json)
(20: URN, tag, arbitrary schemes, file identifiers) and
[anchor.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/anchor.json)
(4: HTTP and URN absolute references to local anchors),
plus 20 Wood controls for order, exact root identity, empty fragment,
query-containing identifiers, escaped/percent-encoded target
pointers, successful reference annotation coverage and sibling
assertions. The oracle denies all external retrieval. Cases with
nested resource IDs, relative resolution, external retrieval and
URI aliases are deliberately outside this subset, not counted as
implemented. Native tests exercise invalid identifier shapes,
unsupported resources, exact reference-prefix boundaries, malformed
targets, shared work exhaustion and nonterminating self-reference.


### Static absolute nested resources

The supplied document can now contain multiple named schema resources:
a root or nested schema may declare an absolute `$id` in the same
bounded ASCII syntax as the preceding root-only subset. Distinct
exact identifiers establish separate local fragment and anchor scopes.
A local fragment or empty reference starts from the nearest ancestor
resource, or the anonymous document root if there is none. An exact
absolute reference selects a resource in the supplied document and
may address its root, a relative-to-that-resource JSON Pointer or a
static anchor. No registry outside the document is used.

Resource and anchor lookup scans only admitted schema-valued
locations, not arbitrary JSON literals. Duplicate exact identity
strings (including the empty-fragment equivalence) are rejected.
Anchors are unique within a resource, not across nested resource
boundaries. The search for an anchor stops at a different named
resource irrespective of member order. Local resource discovery uses
the canonical schema path to find the deepest ancestor even when a
parent's identifier occurs after its child in source order. The
borrowed resolver still receives a canonical document-root pointer,
so diagnostics identify the actual schema location. References and
annotation coverage use the same resolution path.

This is deliberately an exact-identity static subset. RFC3986 URI
aliases are not normalized or recognized; uniqueness is checked for
the admitted lexical identities only. Relative identifiers and
relative references other than an empty or fragment-only reference,
nested dialect changes, dynamic/recursive URI scopes, arbitrary
resource registries, and every external resource remain unsupported.
No URL is retrieved, even for file: or HTTP identifiers.

The new scans share existing work/depth bounds. A local ancestor
search prunes unrelated subtrees; exact identity lookup checks the
whole admitted document for duplicates. Full schema preflight still
validates all resource declarations, including unreachable ones. No
search follows a reference graph. Reference cycles during evaluation
and coverage propagate Limit. A large document can exhaust the
shared budget because searches are not cached or indexed. This
prioritizes transparent correctness and explicit resource limits
over an unmeasured performance optimization.

Independent jsonschema 4.26.0 comparison covers four modern raw
official vectors from pinned Test Suite 8f7e745
[anchor.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/anchor.json)
(absolute identifier defining a nested anchor) and
[id.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/id.json)
(nested URN pointer reference), plus 24 Wood controls. The controls
exercise deepest-resource selection independent of source order,
same-named anchors in separate resources, relative local pointers,
recursive root/empty references, escaped and empty schema keys,
reference annotation coverage across local boundaries,
literal data isolation and cross-resource absolute references.
The oracle denies every external retrieval. Native refusal tests
cover duplicate identities/anchors, hidden nested anchors, missing
resource-local pointers, relative/dynamic/external references,
canonical paths and resource-limit cycles.


### Bounded RFC3986 relative static resource resolution

Static document resources can now declare relative identifiers and
reference another local resource using a relative URI reference when
the nearest enclosing resource has an absolute hierarchical base
(with authority or absolute path). A root relative identifier without
a retrieval URI remains unsupported. Empty and fragment-only refs
still use nearest resource scope for anonymous documents and opaque
identifiers, with no assumption about opaque-scheme relative paths.
No host retrieval URI or external registry is introduced.

Resolution follows RFC3986 §5.2 generic component rules, including
base path merge, authority-relative and path-absolute references,
query replacement/inheritance, and literal dot-segment removal.
An empty query or fragment is distinct from absence. Repeated slashes,
raw percent escapes, scheme/authority spelling and query characters
are preserved; percent-encoded dots are not treated as literal dots.
All input path/query/fragment components are checked before dot
removal so malformed discarded segments cannot bypass admission.
Opaque/rootless bases do not support non-fragment relative resolution;
authority-less output paths starting with two slashes are explicitly
refused rather than ambiguously recomposed.

The pinned standard library's `std.url.parse_view` checks syntax of
the resulting absolute identity. Its WHATWG `resolve` method is
not used because its normalization differs from generic RFC3986
resolution. The small internal resolver performs component selection
and dot-segment removal, and claims no generic URL/IRI API or
scheme-specific retrieval semantics. Resource equality is the
resulting absolute URI string, with no additional normalization for
scheme/host case, percent-equivalent aliases or default ports.
Duplicate resolved identities, including IDs expressed through
different relative dot paths, are rejected.

Named and anonymous resources, local anchors, canonical schema
locations and reference annotation traversal use the same static
resource lookup as before. Resource discovery establishes an ID
against the inherited base before descending, independently of
JSON member order. Resource lookup does not fetch URLs even when
network-path references select a different authority: the resolved
identity must already be declared in the supplied document. Dynamic
scope, nested dialect changes and external references remain
unsupported. Input/merged/output text limits are 4096 bytes;
component parsing, copies, merge, dot removal and absolute syntax
checking charge the existing shared work budget. Scope traversal and
reference recursion keep explicit depth bounds. No indexing or
performance improvement is claimed.

Independent jsonschema 4.26.0 comparison covers 34 modern local-only
pinned official vectors from
[id.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/id.json)
(30) and
[anchor.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/anchor.json)
(4), plus 20 Wood controls for relative IDs, nested bases, anchor
and pointer selection, query-only and network-path references,
percent-encoded names/dots and reference annotation coverage. The
oracle denies all external retrieval. The external document test
cases are outside the admitted scope. The Native URI test source
also checks all 42 normal/abnormal resolution examples from
[RFC3986 §5.4](https://www.rfc-editor.org/rfc/rfc3986#section-5.4)
using the strict interpretation of http:g, plus seven targeted
controls. Native schema tests cover malformed discarded segments,
duplicate resolved IDs, opaque/anonymous relative refusal, external
and alias refusal, canonical paths and shared resource limits.


### Complete literal enumeration semantics

Draft 2020-12 Validation
[§6.1.2](https://json-schema.org/draft/2020-12/json-schema-validation#section-6.1.2)
requires `enum` to be an array and recommends nonempty, unique
elements. The earlier Wood-specific empty-array rejection is removed.
An empty enumeration is a valid but unsatisfiable schema, analogous
to a false assertion; validation reports ordinary `Mismatch` with
keyword `enum` at the actual schema and instance paths. The public
`Schema.with_enum` authoring API now admits an empty vector, retaining
the explicit array rather than converting it to a Boolean schema.
Non-array enum values are still InvalidSchema.

Enumeration members are compared with the existing exact JSON
equality semantics, including decimal precision, Boolean/number
distinction, Unicode code points without normalization, unordered
object field equality, and ordered arrays. Duplicate members are
permitted and preserved in their authored representation, including
numeric lexemes; they do not alter the match predicate. No implicit
coercion, normalization or deduplication is introduced.

An empty enum behaves as a normal nonmatch in not, anyOf, oneOf,
allOf, conditionals, contains, referenced schemas and property
schemas. Failed enum branches contribute no evaluated-member or
evaluated-index annotations. Complete structural preflight still
checks all schema positions before evaluation, even if an empty
enum makes an earlier assertion unsatisfiable. Shared work limits
and prepared admission receipts remain unchanged.

Independent jsonschema 4.26.0 comparison covers all 59 raw modern
vectors from pinned
[enum.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/enum.json)
(18 groups, excluding the draft-03-only required syntax), including
six empty-enum cases, plus 30 Wood controls (89 total). Controls
exercise exact huge numbers, numeric lexeme equality, duplicate
entries, NUL and normalization-sensitive Unicode, nested JSON
equality, combinators, references and annotation discard. The oracle
denies external retrieval. Native tests additionally cover empty
typed authorship, malformed enum shapes, full preflight despite
unsatisfiability, canonical diagnostics and resource limits. The
freestanding portable fixture demonstrates empty typed enumeration
and exact numeric matching.


### Bounded ECMAScript Unicode sequence pattern assertions

The earlier prohibition on substituting a differently behaving regex
engine remains in effect. The portable validator now admits a narrow,
explicit ECMAScript Unicode-mode recognition subset for `pattern`,
based on the actual official pattern/propertyNames fixture needs.
This is sequence-only Boolean recognition, not a general regular
expression package or an implementation of arbitrary ECMAScript
regex syntax. It does not provide capture results or execute code.

Admitted syntax:

- Literal Unicode scalar values and escaped ECMAScript syntax
  characters/slash; the common literal control escapes n, r, t,
  v and f. Escaped hyphen is admitted inside a class only.
- Dot (excludes LF, CR, U+2028 and U+2029), scalar character classes
  including negation, empty classes and inclusive literal ranges.
- Start/end anchors at the outer boundaries, case-sensitive,
  not-multiline recognition. Unanchored matching is substring
  matching, including empty matches. End anchor requires actual
  end-of-input, not the position before a final newline.
- Sequence repetition *, +, ?, {m}, {m,}, {m,n}. An optional
  lazy modifier is admitted because no capture or match position
  is returned and greediness does not change sequence recognition.

Grouping, alternation, lookaround, backreferences, unadmitted numeric escapes
and interior assertions remain unsupported. The following Unicode17
section adds the exact admitted shorthand predicates and a single
named Unicode property; other Unicode property escapes remain Unsupported. Unsupported constructs fail
as explicit Unsupported at the pattern schema path, even in
unvisited branches or non-string instances. Malformed syntax
within the admitted constructs and non-string pattern shapes fail
InvalidSchema. This does not claim full ECMAScript syntax error
classification outside the supported subset. No patternProperties
behavior is introduced in this milestone; it remains Unsupported.

The engine decodes Unicode scalars once per input and evaluates
a sequence of predicates through reachability. For each atom and
end index j, a prefix count checks whether any previously reachable
start index lies within both the quantifier interval and the
uninterrupted scalar-predicate run. This is linear in input length
per atom (with bounded class-range checks), not backtracking and
not expansion by a quantifier's numeric bound. Independent caps
are 4096 pattern bytes, 256 atoms, 256 ranges per class, 65536
scalar input length and numeric quantifier bound. Pattern parsing,
scalar conversion, DP buffers/cells, range checks and final
recognition all consume the existing shared validation work budget.
Budget/cap failures propagate Limit rather than a false match.
Prepared admission charges syntax checking, but this implementation
does not persist compiled patterns; evaluation recompiles under
the same budget. No performance benchmark claim is made.

`Schema.with_pattern` retains authored pattern text and allows
representation of external schemas without pretending to validate
unsupported regex constructs. The validator's preflight checks
the supported syntax before instance evaluation. Only strings use
pattern assertions, including propertyNames' decoded member strings.

The independent Node 24.24.0 ECMAScript /u oracle checks 63 direct
goldens (12 pinned official vectors + 51 Wood controls) and 651
deterministic sequence reachability cases (21 patterns across 31
binary strings). The Python jsonschema 4.26.0 checker additionally
agrees with the 12 official vectors and denies external retrieval.
The original modern pinned vectors are from
[pattern.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/pattern.json)
and [propertyNames.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/propertyNames.json).
The 3 newer official Unicode property-escape cases were excluded
from this suite and are now checked in the separate Unicode17 suite. Node recognition controls intentionally include
astral characters, all four dot line terminators, strict end anchor,
Unicode ranges, escaped literals, empty/inverted classes, bounded
repetition, competing quantifier paths and lazy modifiers. Native
tests additionally cover typed authoring, malformed and unsupported
syntax, preflight refusal, canonical diagnostics and shared work
limits. The source contains a freestanding WASM fixture.


### Bounded pattern-selected properties and annotation coverage

`patternProperties` now applies the previously verified bounded
ECMAScript Unicode sequence pattern implementation to decoded JSON
object member names. Each value in the map is a schema. All
matching schemas apply to a member, including overlapping patterns
and a simultaneously matching literal `properties` entry. Empty
patterns match every name; matching is case-sensitive Unicode
substring recognition unless anchored. Non-object instances
satisfy the keyword. The map must be an object and every pattern
and nested schema is preflighted irrespective of instance shape,
matching names or surrounding Boolean branch selection.

The local `additionalProperties` keyword applies only to members
not selected by either local named properties or any local pattern;
it never uses annotations exported by a different applicator.
When ordinary assertions succeed, the corresponding named and
pattern-selected members are evaluated. Explicit additionalProperties
covers the remaining members in that same schema. If
unevaluatedProperties is present, its bounded coverage search now
also considers successful pattern-selection annotations from the
admitted same-instance conjunction, disjunction, conditional,
dependent-schema and static reference branches. Failed branches,
negation, child-instance annotations and unselected conditions stay
isolated. A matching pattern does not make its nested validation
optional; every applicable assertion must succeed.

Pattern syntax, scalar/class matching and repetition limits are
exactly the previously verified subset. Unsupported grouped, alternation, lookaround and other
unadmitted property-escape patterns remain Unsupported during
preflight, even inside pattern map keys. The separate Unicode17
section defines admitted shorthands and the Letter property.
No native regex engine, arbitrary regex, external data retrieval
or dynamic resource scope is introduced.

The assertion pass compiles each pattern once and checks its
member set, with deterministic iteration order. Additional-property
selection and the unevaluated coverage search reuse the same
matcher, checking for any locally matching pattern; they may
recompile a plan during a subsequent member/branch lookup. Every
pattern, input scalar, DP cell, class-range check, branch traversal
and escaped path consumes the existing shared work budget. Matching
errors propagate, never becoming ordinary absence of a match.
The coverage search remains bounded and uncached. No performance
improvement claim is made.

`patternProperties` is also a recognized schema-map position for
local JSON Pointer, static anchor and resource traversal. Canonical
diagnostics use the escaped pattern key as the nested schema
location and the escaped actual member key as the instance location.
`Schema.with_pattern_property` retains the authored regex key and
its nested schema, enabling typed schema construction without
requiring string-assembled JSON.

Independent jsonschema 4.26.0 agrees with 106 goldens: 63 exact
modern official cases from the pinned 8f7e745
[patternProperties.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/patternProperties.json)
(26),
[additionalProperties.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/additionalProperties.json)
(8) and
[unevaluatedProperties.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/unevaluatedProperties.json)
(29), plus 43 Wood controls. This includes all 21 static nested
reference/disjunction cases previously excluded because they
contained patternProperties. The 3 official Unicode property-escape cases were excluded
from this suite and are now checked in the separate Unicode17 suite. The oracle denies every
external retrieval.

A separate Node 24.24.0 ECMAScript /u direct Boolean selection
oracle checks 23 additional Wood cases, including strict dollar
anchoring, line terminators, astral scalars, empty/inverted classes,
escaped literals and overlapping selectors. It also checks the
empty pattern with additionalProperties false: the empty regex
matches every property, so an object with these fields is valid.
Python jsonschema 4.26.0's additional-property helper joins the
pattern keys and truth-tests the joined string, so a lone empty
pattern incorrectly produces a mismatch for that case. This is a
documented reference divergence, tested against ECMAScript
recognition and explicit local selection rather than silently
adjusting expected behavior to match Python. Native tests also
cover typed replacement, malformed map/key/nested shapes,
unsupported syntax in unvisited branches, canonical locations,
limits and portable annotation coverage.


### Unicode17 Letter and ECMAScript character-class escapes

The bounded sequence recognizer admits `\d`, `\D`, `\w`,
`\W`, `\s`, `\S`, and the Unicode General Category
Letter, the union of Lu, Ll, Lt, Lm and Lo. The following optional
regex section adds Decimal_Number and ASCII control-letter escapes. Its exact ECMAScript
case-sensitive aliases are `L`, `Letter`,
`General_Category=L`, `General_Category=Letter`, `gc=L` and
`gc=Letter`, with both `\p{...}` and `\P{...}` (complement).
These escapes are admitted as individual predicates and inside
character class unions, including inverted classes. A character
class range still requires two literal scalar endpoints: e.g.
`[\d-a]` is InvalidSchema in Unicode mode.

Digit is ASCII 0–9. Word is ASCII letters, digits and underscore
(no ignoreCase option). Space follows ECMAScript WhiteSpace and
LineTerminator, including BOM, excluding NEL and U+180E.
Other Unicode properties beyond the admitted categories, scripts,
binary Unicode properties, unadmitted numeric escapes, assertions, groups and
arbitrary regex remain explicitly unsupported. This is not a general Unicode property
registry. Pattern matching and patternProperties share the same
predicates, reachability algorithm and caller-owned budget.

The Letter table is pinned to **Unicode 17.0.0**, matching the
independent Node 24.24.0 ECMAScript /u reference (process Unicode
17.0). It is generated from the authoritative
[Unicode17 DerivedGeneralCategory](https://www.unicode.org/Public/17.0.0/ucd/extracted/DerivedGeneralCategory.txt)
data, vendored unchanged with Unicode License V3 under
fixtures/reference/unicode/17.0.0. See that directory's provenance
README for the exact source blob and SHA256. The generated union
contains 684 disjoint merged intervals and 145,672 letter scalars.
The pinned Blood standard library's Alphabetic derived property
is not General_Category Letter and reports a different Unicode
edition, so it is deliberately not substituted. In particular,
Alphabetic marks such as U+0345 and Letter_Number U+2160 are not
General_Category Letter.

The deterministic development generator
`python3 scripts/generate-jsonschema-unicode-letter.py --check`
verifies the exact source hash and emitted immutable interval table.
No Unicode file is parsed or retrieved at runtime. A binary search
through the immutable table consumes the shared validation budget
at each probe; shorthand tests also consume work. Existing pattern
size, scalar, class-part, quantifier and DP bounds remain unchanged.
Updating the Unicode edition requires explicit source/generation
and independent differential verification; it is not silently
upgraded with the compiler.

The independent Node oracle exhaustively agrees for all
1,112,064 Unicode scalar values for Letter/complement and the six
digit/word/space predicates (8 predicates total), confirming
145,672 letter scalars. It also checks 76 schema goldens (6
previously excluded official Unicode property-escape vectors from
pinned pattern.json and patternProperties.json plus 70 Wood controls).
The official pattern/propertyNames and patternProperties suites
from earlier milestones remain unchanged; the six additions are
tracked separately because Python regex does not implement this
ECMAScript property syntax. Native tests additionally inspect every
generated interval boundary and gap, alias/complement behavior,
class-range refusal, unsupported properties in unvisited schema
branches, Unicode-version-specific letters, shared work limits and
portable execution. No full regex or arbitrary Unicode-property
coverage is claimed.


### Control escapes, Unicode17 Decimal_Number, and complete optional regex vectors

The exact admitted sequence syntax additionally supports ECMAScript
`\cA` through `\cZ` and their lowercase forms, yielding ASCII
control scalars 1 through 26. A following ASCII letter is required
in Unicode mode, including inside a character class. These escapes
are literal scalars, so valid ranges such as `[\cA-\cC]` work.
Malformed control escapes fail InvalidSchema; the later numeric literal
section extends hexadecimal escapes. Word-boundary assertions, groups and unsupported property
names still fail closed.

From the same pinned Unicode17 DerivedGeneralCategory source we
generate the exact Nd (Decimal_Number) category: 72 merged
intervals, 770 scalars. Accepted property-value aliases are
`Nd`, `Decimal_Number`, and `digit`, alone or with the exact
`gc=` / `General_Category=` name. Both `\p{...}` and
`\P{...}` are admitted, including character class unions.
Decimal_Number includes non-ASCII digits and is not the ASCII
`\d` shorthand, nor the broader Number category. General_Category
other than Letter and Decimal_Number remains unsupported. No new
Unicode data or runtime loading is introduced. The existing offline
generator now verifies/emits both immutable tables, and each binary
search probe consumes the shared work budget.

The independent Node 24.24.0 Unicode17 oracle now exhaustively
compares 1,112,064 Unicode scalars for 10 predicates: Letter and
Decimal_Number with complements, plus the six ECMAScript shorthands.
It verifies the previously admitted 76 Unicode-related schema
vectors and all 91 pinned optional regex vectors: 79 from
[optional/ecmascript-regex.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/optional/ecmascript-regex.json)
(21 groups), and 12 from
[optional/non-bmp-regex.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/optional/non-bmp-regex.json)
(2 groups), plus 43 Wood controls (134 optional-regex vectors).
These include control escape spelling, non-ASCII decimal digits,
astral literals with repetition, exact ECMAScript anchors and
line terminators, and patternProperties selection. The optional
suites are recognition evidence, not a claim of complete ECMAScript
regex or full JSON Schema vocabulary coverage. No arbitrary host
code, regex backtracking or external resource retrieval is used.
Native tests separately check Decimal_Number interval boundaries,
malformed control and property-range syntax, unsupported properties
in unvisited branches, shared work limits and portable execution.


### Bounded numeric literal escapes

The sequence matcher additionally recognizes ECMAScript Unicode-mode
literal escapes: two hexadecimal digits after `\x`, four after `\u`,
braced code points `\u{...}` up to U+10FFFF, and `\0` only when
not followed by a decimal digit. Class-only `\b` represents U+0008;
word-boundary assertions outside classes remain unsupported. These
forms work as individual predicates and character-class range endpoints.
Numeric spellings of syntax characters are literal, never operators.

Adjacent fixed-width high/low surrogate escapes form one non-BMP
scalar predicate; braced escapes do not participate in this pairing.
A standalone escaped surrogate is a valid regex literal that cannot
match any strict admitted JSON string scalar. A class range may span
surrogate code units, but only actual Unicode scalars can match.
Raw unpaired JSON surrogates are still rejected at DOM admission.
Invalid hex digits, truncated escapes, empty or out-of-range braced
code points, and decimal digits following `\0` fail InvalidSchema.
Backreferences, octal escape behavior, assertions, groups and
alternation remain unsupported, not silently ignored.

All escape parsing, including inspected surrogate-pair digits, shares
the caller's work budget and the existing 4,096-byte pattern bound.
Accumulation checks the code point ceiling before multiplication.
The same matcher serves pattern, propertyNames, and patternProperties;
there is no new engine or runtime dependency.

Reference: [ECMA-262 RegExp pattern syntax](https://tc39.es/ecma262/#sec-patterns),
Unicode-mode RegExpUnicodeEscapeSequence, CharacterEscape and ClassEscape.
The independent Node /u verifier
`scripts/check-jsonschema-numeric-escape-reference.mjs` checks 80
static schema/instance goldens and 18 invalid-pattern syntax vectors,
including astral pairing, literal delimiters, Unicode ranges, class
backspace, NUL, and object selectors. These are additional Wood
goldens, not new claims of official test-suite coverage.


### Bounded local dynamic-reference static fallback (historical milestone)

Draft 2020-12 [Core §8.2.3.2](https://json-schema.org/draft/2020-12/json-schema-core#section-8.2.3.2)
defines dynamic references in terms of an initial static resolution and a
potential dynamic-scope override. Wood now admits only the cases whose
result is independent of the runtime resource evaluation path:

- `$dynamicAnchor` declares a named anchor in the same static resource
  namespace as `$anchor`. Both share name validation and duplicate
  detection. Ordinary `$ref` always stays static.
- `$dynamicRef` without a plain-name fragment (including JSON Pointers),
  or initially resolving to a plain `$anchor`, is the corresponding static
  reference, even if other dynamic anchors have the same name.
- A dynamic reference initially resolving to a `$dynamicAnchor` is
  admitted only when its name occurs exactly once among dynamic anchors
  throughout the admitted document's schema locations. A dynamic override
  is then impossible. Ordinary static anchors and literal instance data do
  not participate in this proof.

If another dynamic anchor has that name, admission fails at the
dynamic-reference keyword with Unsupported, even when the competing
resource is unreachable for the particular instance. This is deliberately
conservative: both true override cases and paths that would not enter the
competing resource are refused. No dynamic scope stack, external resource
retrieval, dynamic recursion override or general dynamic-reference
compliance is claimed. Missing static targets still fail InvalidSchema.
All traversals share the existing depth, pointer and work limits,
including annotation coverage for adjacent `unevaluatedProperties` and
`unevaluatedItems`. Both reference keywords can coexist and contribute
annotations only after their assertions succeed.

Evidence: pinned JSON Schema Test Suite 8f7e745
[dynamicRef.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/dynamicRef.json)
(blob 0e7c0ebd3a28b313f269a64dd24403340cd44812) contains 23 modern
Draft 2020-12 groups / 48 cases. Of 18 local groups / 35 cases, this
subset admits 11 groups / 18 cases, rejects the seven remaining groups
requiring dynamic scope or an ambiguity proof, and intentionally excludes
all five external-schema groups. The independent jsonschema 4.26.0
oracle checks the 18 admitted official cases plus seven Wood cases
covering sibling annotation union, recursion and opaque literal data.
It agrees directly on 23/25 cases; the reference library incorrectly
uses dynamic resolution for the two official ordinary-$ref-to-dynamic-anchor
cases. Both divergences are asserted explicitly, and the equivalent
static-`$anchor` schema is independently checked against the official
goldens (25/25).
The full suite remains a future target, not a compliance claim.


### Document-local dynamic resource scopes

The bounded static-fallback milestone above is superseded for
document-local resources. Draft 2020-12 Core §8.2.3.2 requires an
initial static reference resolution before dynamic resolution can
select an outer resource's matching dynamic anchor. Wood now retains
the actual resource evaluation path, outermost first. A plain-name
fragment whose initial target is a dynamic anchor selects the first
matching dynamic anchor among those resources. Ordinary `$anchor`
does not participate; pointer fragments and initial plain-anchor
targets remain static, as does ordinary `$ref`.

The evaluator and annotation-coverage replay share one private scope
representation. Entering a schema uses its nearest lexical document
resource, while reference jumps do not enter the physical ancestors
between document root and target. Descending through evaluated
subschemas, references, conditions and dependencies enters the
selected resource. Leaving a branch restores the caller's scope
because every nested scope is a path-local value, not a mutable
global registry. This also applies to replay of successful branches
for `unevaluatedItems` and `unevaluatedProperties`: their references
resolve with the same active resource order as assertions.

Preflight validates the initial static targets and all local anchor
declarations, but does not evaluate a dynamic path or reject two
different resources merely for declaring the same dynamic anchor
name. Duplicate names in one static resource still fail. Admission
records the presence of `$dynamicRef`; PreparedSchema retains that
private metadata and charges the same original admission work as
ordinary validation. Documents without dynamic references use the
disabled scope and retain original logical evaluator charges.
Dynamic resource lookup, scope entry and copies, and anchor searches
all share the original budget; the 128-depth evaluation limit,
129-entry scope cap and URI/pointer/path bounds remain explicit.
Scope tracking is intentionally straightforward and bounded rather
than indexed or memoized; performance measurements should guide
future changes.

Evidence: all 18 local modern groups / 35 cases from pinned
`dynamicRef.json` now have native contract vectors, including
multiple paths, outermost precedence, skipped physical resources,
ordinary ref fallback, and leaving a conditional resource.
Thirteen Wood cases extend these with document-bundled strict-tree
recursion, annotation replay and static-fallback controls.
The pinned Python reference agrees directly on 46/48 cases; the two
previously documented ordinary-`$ref` reference divergences are
also checked through equivalent static-anchor-only contracts.
Prepared and ordinary validation share the same budget and
dynamic-target diagnostics. The portable smoke exercises an
overridden resource and rejects an unevaluated property.

External-schema groups remain outside this validator's contract:
no network retrieval, external registry, cross-document loading,
or nested dialect support is introduced. The five external groups
/ thirteen cases in the pinned suite are not claimed as covered.
A document can explicitly bundle local resources with the correct
identities, but this is not an implicit bundling operation.


### Typed resource and reference authoring

Use `Schema.with_id(schema, uri)`, `Schema.with_dynamic_anchor(schema,
name)` and `Schema.with_dynamic_ref(schema, uri)` alongside the existing
`with_anchor`, `with_ref` and `with_definition`. These complete the
resource/reference representation builders for the supported core.
They produce the actual wire keys, not a separate intermediate schema.
Anchor methods share the same plain-name validation; URI methods
preserve the original spelling, including relative references,
percent escapes, empty references and query text. The document's
base and target identities, identifier syntax, duplicate anchors,
and external reference refusal still belong to `check_schema` /
preparation. Authoring does not resolve or load any resource.

The independently compiled `examples/jsonschema-wasm` consumer
constructs a bundled dynamic override using these methods and
validates the resulting exact JSON document, then exercises it
through prepared schema validation. Known properties and unrelated
extensions retain the existing authoritative DOM ordering and
lexical number fidelity.

Core test audit at Test Suite revision 8f7e745:
- [id.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/id.json):
  all 52 local cases already represented as exact native fixtures.
- [ref.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/ref.json)
  (blob 493b5f0d0a2a0a162f5340f89d242f65dfded282):
  39 local cases, of which 12 already existed as exact literal
  case rows. The other 27 are now independently checked by
  `scripts/check-jsonschema-reference-official.py`, including
  escaped names, recursive root, literal reference-looking data,
  boolean targets and adjacent unevaluated scope.
- [dynamicRef.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/dynamicRef.json):
  all 35 local modern cases have native contract vectors, as above.
- [vocabulary.json](https://raw.githubusercontent.com/json-schema-org/JSON-Schema-Test-Suite/8f7e745/validation/tests/vocabulary.json)
  (blob 00b1a66369417353a6e2f2b9a40fa85f86fb91c1):
  all three modern groups / seven cases require external custom
  metaschemas. They are deliberately outside the admitted dialect.

These counts describe exact fixture coverage, not general
Draft 2020-12 compliance: external references/custom vocabularies,
format assertions, unsupported regex constructs and non-schema
reference targets remain explicit boundaries.
