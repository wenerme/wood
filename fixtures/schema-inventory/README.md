# Pinned SDK inventories and reviewed coverage

These are generated **declaration facts** from the official Python SDKs, not
copied implementations or a complete API specification. OpenAI is pinned at
`3b72e6a13e23e746405fd3fe0b30746cda2c5532`, Anthropic at
`d95e7cfb36b3e0096bb969283ec6e069e849c8b1`. The manifest records each
source path and exact Git blob content SHA-256, the immutable commit, seed scope,
and upstream LICENSE (Apache-2.0) hash. Each types shard has a separate
SHA-256; shards are bounded below 90 KB for review and transfer.

- **Chat**: chat types subtree and discoverable relative-import type files.
- **Responses**: Responses subtree and discoverable relative-import type files.
- **Messages**: stable create/response, count tokens, raw stream event and
  shared error seed declarations and their discoverable relative-import
  type files. This is not the entire Anthropic SDK (especially not its beta surface).

An independent `endpoints.json` lists six Chat, seven Responses, and eight Anthropic Messages/batches stable SDK resource methods (including six P1 batch endpoints), with pinned resource module digests. It records scope without implying codec/client implementation.

The inventory includes declared classes, directly declared fields, declared
type aliases, explicit union alternatives and literal occurrences. It retains
SDK annotation strings, syntactic requiredness, field aliases, and class bases.
It does not flatten inheritance, resolve every re-export, generic,
annotation or type alias, infer wire optional/null semantics from the SDK,
or extract endpoint transport behavior. The inventory counts are numbers of
SDK declaration sites / field declaration sites / direct variant sites, not
counts of unique wire types, endpoints, or percent implementation. Different
profiles can share types; do not sum these as a provider-wide denominator.

A separate `<family>.coverage.json` ledger records explicitly reviewed claims
for the SDK revision and canonical inventory digest. The baseline review
covers selected top-level DTOs for Chat create, Responses create and
Messages create/count-tokens. Other endpoints, declarations, nested fields,
or variants are not implied by these claims. Declaration IDs are
`source/path.py#ClassOrAlias`; field IDs append `.wire_name`; variant IDs append
`@union:Type` or `@literal:<JSON value>`. Scope additions require regenerating
the inventory and reviewing stale claims, not silently copying them.

Dimensions: typed construction, typed read, decode, encode, unknown
preservation, structural validation, fixtures, streaming, operations and clients. All statuses
default to **unassessed**; this is not implemented and not necessarily missing.
Reviewed `partial`, `implemented`, `missing` and `not_applicable` each need a
reason. Positive claims must point to repository-relative `path#literal`
evidence. A wire DOM round trip is not typed construction/read coverage.
Each type, field or variant claim is independent; parent claims never
propagate. The checker verifies provenance structure, shard hashes, inventory
identity, target names, states, and evidence references, not the correctness
of the referenced Blood code. Review and execute real compiler tests for
behavioral claims.

Offline verification (Python standard library only):

```sh
python3 scripts/schema-inventory.py check
python3 scripts/schema-inventory.py check --json
python3 scripts/test-schema-inventory.py
```

For reproducible extraction, use local read-only Git clones containing the
pinned upstream commits. No SDK installation or execution is required.
For example:

```sh
python3 scripts/schema-inventory.py generate openai-chat /path/to/openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532 --verify
python3 scripts/schema-inventory.py generate openai-responses /path/to/openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532 --verify
python3 scripts/schema-inventory.py generate anthropic-messages /path/to/anthropic-sdk-python d95e7cfb36b3e0096bb969283ec6e069e849c8b1 --verify
```

Without `--verify`, generation replaces the selected profile files.
This intentionally fails the old coverage ledger until reassessed.

## Reviewing upstream revisions

Use the same local Git clone, with both immutable commits available, to compare
a proposed revision against the checked-in inventory **without rewriting it**:

```sh
python3 scripts/schema-inventory.py diff openai-chat /path/to/openai-python <new-full-sha>
```

The deterministic JSON reports added and removed declaration/field/variant
sites, changed annotations/requiredness/aliases/bases, changed module hashes, and
reviewed sites needing attention (including existing claims in changed
modules). It deliberately does not migrate coverage claims or assume unchanged
syntactic declarations have unchanged wire behavior. Recheck official endpoint
documentation, codec behavior and fixtures before regenerating the snapshot or
reasserting coverage.
