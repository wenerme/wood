# Anthropic native Messages SSE reader with mixed typed workflow

Pinned official Anthropic Python SDK d95e7cfb36b3e0096bb969283ec6e069e849c8b1:
- src/anthropic/_streaming.py blob 593a437149e3688102739da948e29039a61f0e88
  (named SSE and ping/error policy).
- src/anthropic/lib/streaming/_messages.py blob 49fe6438682c94e37fb7cbc416615027109ac21c
  (thinking append, signature assignment, citation append, cumulative usage).
- src/anthropic/types/raw_content_block_delta.py blob 7a7daf065bd7f9a6145739b8c79836bb6d2cf89c
  (5 known delta alternatives).
- src/anthropic/types/raw_content_block_start_event.py blob ff11cdaf2e44851db595f1cc99216e3422c23035
- src/anthropic/types/raw_message_delta_event.py blob f0ba9692c70aaf916e27a9aaf1ea43bca27fabb0

Stable block/delta DTOs already implemented; intentionally opaque browser
toolset/state contracts remain out of scope. Real missing integration:
typed Anthropic SSE reader over existing bounded framer. Distinct from
native MessageCollector and from execution transport; no accumulating event
list, no inference, tool actions, automatic next operation, retrieval,
interpretation of supplied reasoning/signature/citation data, or retry.
Known explicitly named events require matching JSON type; data-only
and generic message frames with JSON type are tolerated. Unknown named
frames preserved as opaque raw without JSON assumptions, data-only unknown
JSON records retain open native variant. Ping exposed (SDK filters ping;
documented deliberate forward-compatible difference). Errors delivered
once as typed values and finish reports in-stream failure. EOF requires
message_stop and complete SSE framing; trailing CRLF/comments admitted but
no subsequent data event. Native collector separately validates block
structure, terminal state and supported aggregation. Consumers needing
semantic collection must not silently ignore opaque frames. Framing budgets,
single-frame backpressure and cancellation explicitly bounded. All URL
and payload strings are neutral offline fixtures, no credentials or host
network access.

External example exercises actual stream framing at every byte, supplied
opaque reasoning text/signature, Unicode text/citation with exact unknown
numeric extension, fragmented fixed tool input, ping, cumulative output
and updated input usage. Caller explicitly supplies fixed tool result,
constructs typed document+assistant history and prepares a second exact
declarative native operation with mock response and final usage. No tool
is executed, no arbitrary tool dispatch, no recovery/reconstruction of
unprovided data. Optional collection and event-only reader are separate.
No new native DTO breadth claimed; conservative conditional streaming
coverage for only observed variants and specific fields, not unrelated
browser/server tools or all optional fields. Await actual compiler slot.

## Actual scoped verification
Exact main9670c866e5a7a2a722271e1009afdd1e0668f386 tree
e601cf5d28dc369317b1c3af8cfa99ba6304b983 isolated. Blood0.0.30 frozen5,
max1 job. Anthropic + operations + external importer scoped check PASS,
lint0, uncached Native118/118. No source corrections necessary.
Actual freestanding Wasmtime export returned1 imports0 raw708131
gzip215726 SHA256
0321dd42d532bd392a73b14445cb08b1fcf78e12b0bd9a135f0ec3f7400fbd30.
Native/WASM Blood source checksum unchanged. Actual merged canonical ledger
checker PASS1810 IDs,31 streaming evidence dimensions (30 unassessed and 1
prior partial upgraded), no new DTO breadth claim. The typed fixture
observed all five delta variants and the exact supported frame and mixed
history workflow, distinct from remaining untested block/event details.
