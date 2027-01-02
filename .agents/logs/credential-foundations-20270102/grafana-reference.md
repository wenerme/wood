# Provider compatibility reference: wenerme/wode-gf-cli

Reviewed immutable commit [cd7258a8c5ca3d2820777d24cd50399746dad37c](https://github.com/wenerme/wode-gf-cli/commit/cd7258a8c5ca3d2820777d24cd50399746dad37c)
on 2027-01-02. No live Grafana requests, updates or credentials. The
following are observations of Wode code and its reported upstream behavior,
not newly reproduced server compatibility claims.

| Source | Blob | Design lesson |
| --- | --- | --- |
| src/client.ts | e02333165662dde54ec0e882594ecf826c872e79 | Explicit base/defaults, raw status/bytes and optional Basic/Bearer convenience; Wood should add strict origin-bound credential injection and avoid leaking raw provider response or credential-bearing URL into diagnostics. |
| src/dashboard/model.ts | 30142991f04508acdcbff9ae557e34036c32a9a8 | Native resource recognition, recursive layout inspection, v2beta1 transformation shape checks and deliberate writable metadata filtering belong to a pure version-specific adapter. |
| src/dashboard/versions.ts | d51555b80dc2097806ac4b30477e01c22ad73e33 | Conversion evidence and storedVersion determine native representation. Legacy history may be bare array or page envelope; K8s history fallback is scoped to known failure. Classic id+version/overwrite:false and v2 resourceVersion are distinct optimistic preconditions. |
| src/lib/alert-rule-write.ts | ba33367c7a9ea55f8fbab09ba371a315d0c94c2c | Code reports 13.1.0 provisioning PUT can reorder rules; ruler group replacement preserves order but has sibling overwrite/deletion race without atomic precondition. Provenance-specific behavior, explicit defaults vs absent, and readback are value beyond schema generation. |
| src/commands/sync/support.ts | bdee5bd279c7b7d0973839ebe36a2c65b16a93ab | Resource order, explicit classic/v2/auto selection, local named subset and dry-run counts are orchestration decisions. |

Wode's detection helper returns classic on any single-resource 404; for
Wood, separate proven endpoint availability from resource existence and
preserve ambiguous detection as Unknown rather than silently downgrade.
403, malformed conversion metadata or failure must be reported with
diagnostic evidence and support explicit selection. Never automatically
use a classic write after an uncertain V2 read. A future adapter should
have fixture cases for native v2, converted classic, conversion error,
ambiguous 404, resourceVersion conflict, and no lossless downgrade.

The alert-rule group race is explicitly documented upstream in the source.
Do not claim readback fixes lost updates, nor add automatic retry that
overwrites a newer state. Preserve separate pure transformations,
read-only capability discovery and explicitly authorized writes. We do
not migrate the entire Grafana client in this milestone.
