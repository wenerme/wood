# Inert Anthropic browser_state result metadata

Pinned official Anthropic Python SDK d95e7cfb36b3e0096bb969283ec6e069e849c8b1:
- browser_state_block_param.py 4de90109df64aa98b85519fa9037684056e42771
- browser_state_tab_entry_param.py e82ad67ab5a708ceda0fa9c3cc6b68bc8db2a2ad
- browser_state_change_param.py e32ac2ea3ce1199fc150066bf34d81b26075bb7f
- browser_state_change_tab_opened_param.py b8d686fe303ea634e270d4c7d19f4774d91a6506
- browser_state_change_download_started_param.py 6094314829d09c7079740018620aefb709d89ac2
- browser_state_change_download_completed_param.py 996738272d976059274b392de983a20730935a3a
- browser_state_change_download_failed_param.py 3326f9af05a237c92860e6f4783d5fc34d3aecc5
- tool_result_block_param.py ff8c88107c7c148794ebecc874b4c5b040fef05d

Only DTOs for supplied result telemetry, no browser/computer toolset
declarations, navigation, downloads, filesystem access, live URLs, actual
credentials, real state acquisition, arbitrary tool execution, state
machine, provider inference or automated continuation. Every identifier,
URL, title, path and error is treated as inert supplied wire data.
Fixtures use blank and fixture.invalid values, opaque path strings, static
synthetic toolset labels and fixed mock response; not server acceptance.

ToolResultContentBlock.BrowserState now contains canonical typed
BrowserStateBlockParam instead of raw DOM; repository had no consumers
constructing previous raw variant. Existing raw broader Messages wire
representation remains for forwarding. Known nested fields validated
structurally; unknown fields and future discriminators retained.
Opt-in shape checks are purely internal consistency: unique tab IDs,
one active tab when nonempty, nonempty change list if present, tab_opened
references supplied inventory, one record per download ID per result,
one browser_state block and non-error result, status/is_error conflict.
No actual resource verification, cross-call state tracking, or
authentication/authorization. Tolerant decode preserves missing, null,
zero, false, empty collections/strings and unknown extensions; strict
validation is separate. Known size_bytes is exact nonnegative u64.
Existing browser-state raw compatibility fixture remains intact.

Source-only coverage proposal actual canonical IDs/markers. No claims
until scoped Native/WASM verification. No operational toolset coverage.

## Actual scoped verification

Exact main6f11a669d2499cfb228b128532c820e6b066709e tree
bbdf0af84430cb4e005e3023e447ee4a732250fd isolated, Blood0.0.30 frozen5
max1. Anthropic + operations + independent importer check PASS, lint0,
uncached Native122/122. No source corrections. Actual freestanding
Wasmtime export=1 imports0 raw479599 gzip155239 SHA256
a8e6a47105c239a7b1cb0225b11dc350c42ec70d4f1827d11f9a007d7e18ed05.
Source checksums unchanged through Native/WASM; actual merged canonical
ledger check PASS1810 IDs,39 sites/78 formerly unassessed typed dimensions.
Only inert wire metadata tests, not browser, real downloads, system access,
credentials, provider execution or operational toolset coverage.
