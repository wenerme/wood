# Explicit OpenAI strict object-shape proof (verified offline candidate)

Base 1516d22571c92f9f506763ff531b818048a49187.
Official OpenAI [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
and [Function calling](https://developers.openai.com/api/docs/guides/function-calling)
reviewed 2027-01-02: response schema root object, all declared fields
required, every object closed with additionalProperties false, nullable
required fields for optional values, and nested anyOf supported.
Strict supported keywords and limits vary with model; these docs
describe unsupported compositions and additional fine-tuned restrictions.

Current Chat/Responses DTOs intentionally retain schema DOM and strict
presence without enforcing model/provider restrictions. Keep them
unchanged. The optional check lives under wood.api.openai.schema within
the existing cohesive cap-free package (already depends on wood.json
and wood.jsonschema). It consumes an admitted Schema, traverses actual
schema positions only, does not rewrite the input or serialise/reparse,
and is separate from general JSON Schema validation. A successful call
is evidence only for this common shape; not full provider compatibility,
supported model, fine-tuned restrictions, name/size limits or server
acceptance. It cannot authorise any request or response parsing.

Root must be the literal object type (no root union). Object positions
need explicit properties and required lists, exactly the declared keys,
no duplicates, no additional properties. Array items and nested anyOf
are traversed, nullable two-kind type allows one concrete kind and null.
Unsupported references (including local), $defs, schema booleans,
unknown keywords, other composition and untyped schemas refuse; do not
claim these are all rejected by OpenAI. Recognized non-schema literal
keywords (enum, const, descriptions, bounds and pattern) do not hide
schema positions and are not validated by this shape-specific check.
Nested arbitrary literals are not traversed, no external retrieval.
A single monotonically spent work limit charges node visits, key scans,
path construction and required-set operations; depth cap 64.
Generic structural validation may be requested separately; do not equate
this check with authoritative API-side admission.

Independent importing test constructs a typed Blood Weather DTO, derives
its schema once, explicitly checks shape, and passes the unchanged same
schema to both Chat nested json_schema and Responses flat text.format.
Compiler-derived omitted FieldPatch DTO is not silently rewritten.
Official get_weather examples are tested with required enum and nullable
required values; synthetic nested array/anyOf, open object, escaped
JSON pointer, duplicate/missing/extra required and unsupported refs
exercise failure shape. No network, no paid request, no real credentials.

Actual pinned verification from integrated base
6f11a669d2499cfb228b128532c820e6b066709e; isolated copy of the
unchanged provider package and its schema/wire/json/jsonschema
dependencies, plus changed source and independent importing example.
Blood 0.0.30 (#b47e811c), BLOOD_JOBS=1, verdict cache disabled:
check passed, lint zero findings, Native 4/4 test groups passed.
Fixture also passes non-strict omission schema unchanged to Chat codec
after explicit strict check refused it; 1,024 work limits for a nested
object demonstrate monotonic refusal/success without bypass. Escaped
local fragment fixture uses JSON # to avoid Blood raw string
delimiter collision. No WASM build or live API request for this scope.
