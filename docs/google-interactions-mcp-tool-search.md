# Interactions MCP and Tool Search observation schemas

Provider-native data representations only. No tool registration, loading,
discovery, endpoint configuration, authentication, networking, MCP
connection, execution, or provider invocation. These DTOs describe observed
wire metadata and do not grant capabilities.

Pinned Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):

| Native contract | Pinned SDK source/blob |
|---|---|
| MCP server tool call step/delta | mcpservertoolcallstep.py e6e56f7becdd24131a07b50aa367a33866831459; mcpservertoolcalldelta.py 26e889976d173c2a824f3d77a3168d35422bd588 |
| MCP server tool result step/delta | mcpservertoolresultstep.py 9ac101739782a9231c0051a8003172171aeac7fb; mcpservertoolresultdelta.py c33bef541f5c5584ff743316816d58f6d4a2d209 |
| Tool Search call/args/delta | toolsearchcallstep.py 7b3953175100d933ddea6cfdd6a37ed0fb215986; toolsearchcallsteparguments.py 8df320e6d22b0bcdcbc7e3663bff41b32d73734a; toolsearchcalldelta.py 2a9e0bd5252ed247717c0c2361db3812f476742d |
| Tool Search result step/delta | toolsearchresultstep.py f75f9ef6511aefff5f68d162dfdf686583ec39f5; toolsearchresultdelta.py e2b87f04015254878844d9e056d70ee0cdef0ef9 |

MCP call requires id, arguments object, name and server_name; call delta
requires arguments object/name/server_name without id. The full result
carries call_id and the same object/list/string ResultValue union as
FunctionResult; result delta omits required call_id. Both result types have
optional name and server_name. Unknown fields remain literal data; neither
has a documented is_error or signature field. No synthetic status or
function arguments fragment conversion.

Tool Search call requires id and arguments object, with optional reported
function_names and signature. Call delta may omit arguments. Full result
requires call_id; both step and delta have optional ordered
FunctionDefinition lists and optional signature. Reuse existing declarations
and result union; do not interpret discovery data as executable methods.
The declared result list is specifically FunctionDefinition (not a
generalized Tool union), so a wrong discriminator is rejected.

Native known shapes strictly decoded, future extensions preserved.
Coverage: 7/7 SSE envelopes, 24/24 Step variants, 29/29 Delta variants,
5/5 common Content variants, 6/6 function-result subcontents.
