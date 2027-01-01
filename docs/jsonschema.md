# JSON Schema representation and authoring

`wood.jsonschema` is a capability-free, transport-independent domain for
constructing and carrying JSON Schema documents. It is not a schema validator
and does not impose OpenAI, Anthropic, MCP, or other providers' restrictions.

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
unions, enum, const, description, default, examples, anyOf/oneOf/allOf,
`$ref` and `$defs`. `with_dialect` records an explicit `$schema` URI but never
implies validation; a dialect is not inserted automatically. More keywords,
including vendor extensions, can be represented verbatim as JSON via
`with_keyword`. Provider-specific restrictions and transformations belong
above this package.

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

No reference resolution/fetching, meta-schema or instance validation,
semantic equivalence checks, URI validation, scope management, default
application, regex validation, provider restriction checking, generation
beyond the upstream derive subset, or network/host side effects are
implemented. Callers own input size budgets and semantic interpretation.
Future schema evaluation or provider compatibility should have its own
explicit contracts and tests.

## Verification

Blood 0.0.30: 7 native sibling tests, check and lint (0 findings), then
`wasm32-unknown-unknown` freestanding smoke through Wasmtime 52.0.1.
The exported scalar `wood_jsonschema_smoke` builds and edits a schema
while retaining an oversized integer lexeme and explicit null, then
compares independently expected JSON and returns 1 on success. This proves
portable compiled execution in the tested host; it is not a claim of
browser integration or full JSON Schema validation.
