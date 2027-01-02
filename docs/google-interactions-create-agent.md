# Interactions agent create request

Native schema-only request for the agent branch, separate from model create
because its required identifier and legal documented fields differ. All 18
agent root fields are represented. No agent execution, transport, provider
invocation, capability selection, policy application or credential handling.
Shared Input, tool definitions, labels, response formats and webhook
metadata reuse the model-create DTOs without a structural inheritance layer.
Environment and safety declarations remain nested opaque; response format
coverage remains partial. AgentConfig is 3/4 typed discriminators; the
documented CodeMender branch and unfamiliar types remain opaque, never
executed. Dynamic preserves additional properties, Antigravity has two
optional typed metadata fields, DeepResearch four. Agent IDs are open strings,
not a registry or eligibility promise. Missing/null/false/zero/empty values
remain distinct. The model-only fields are not typed fields of agent requests;
as unknown fields they remain preservable without silently normalizing them.

Pinned Python GenAI 3.12.0 revision
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- createagentinteraction.py bc279dd2272ea995c548b5f901882385a444b184 (18 root fields).
- agentoption.py 940788447413ee1d2eda4581c2ca17201a694deb.
- dynamicagentconfig.py c19a2feedc71c2098ed8939a834deac933b6971b.
- antigravityagentconfig.py 9aae23880a8dd964158655ce20af704f67ba6528.
- deepresearchagentconfig.py 7ecac25128252e3c1524eb4b3f40d6f0fdf83ae2.
- codemenderagentconfig.py 6c95b2699cf40f47fa4d6ba9cb0a78b1b156f150.

Offline direct construction and independent importer verify the wire
contract; no external agent service is required. No claim of comprehensive
nested config/response coverage or runtime behavior.
