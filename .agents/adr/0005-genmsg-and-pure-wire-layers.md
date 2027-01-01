# ADR 0005: Pure wire foundations and item-based generation capability

Status: Accepted, 2027-01-01.

User direction: organize reusable protocol mechanics under api, with a short generate-message capability namespace. Open Responses is a reference, not a wholesale dependency. Keep provider-native wire schemas intact; separate shared wire access, transport framing, semantic capability schema, protocol projections and collection.

Decision: extracted shared strict JSON access to api.wire; implemented api.sse byte decoder, api.genmsg typed items/events/tools/service contract, api.genmsg.adapter.openai native-to-IR projections and api.genmsg.collect pure terminal/fragment validation. Source is authoritative for same-protocol emission. Cross-wire conversion is refused until explicit per-field loss reports exist. No credentials, HTTP or runtime tool execution in these packages. Just is the requested primary task runner; keep existing scripts as implementation of the pinned Blood CLI. See docs/genmsg.md for covered and missing semantics.

Consequences: additional protocols can reuse wire access and item/event contracts without depending on OpenAI or a transport. The first collector is intentionally strict and partial (Responses semantic events, not a complete implementation of the Open Responses state machine). Tests and actual WASI prove a vertical slice; no broad compliance or runtime claims.
