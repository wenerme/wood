# Interactions Google Search and URL context metadata

Schema-only representation of provider server-tool call/result steps and
their corresponding deltas. No search, web access, URL fetching,
rendering/execution of returned snippets, signature validation, network
or provider requests take place.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions),
and official [Interactions streaming wire examples](https://ai.google.dev/gemini-api/docs/streaming):

| Native contract | Pinned SDK source/blob |
|---|---|
| Google search call, arguments | googlesearchcallstep.py d9c25d787546b104e35864d2115be1cacca166f5; googlesearchcallarguments.py 7896c4bed60ac9154bf2296ba4d5c45c4f2f0415 |
| Google search result step/item | googlesearchresultstep.py 5ef273ef488e0ad846f44a0d4964e7eff2098d0a; googlesearchresult.py 966eb656719cc2a7e1885a39ec4ffbc837762971 |
| Google search call/result delta | googlesearchcalldelta.py 09fee7f83b4005db12ace13e21fee11c89db4368; googlesearchresultdelta.py be6b893572b6616b87e0150fbe528210f7e57910 |
| URL context call, arguments | urlcontextcallstep.py 937de031b53236c2a2ef97b7a06b73069a7a6ae5; urlcontextcallarguments.py 148a677060dc05ee01aa7093da99d0a555b34904 |
| URL context result step/item | urlcontextresultstep.py 95a692d45ca01595cd2d8844e33552916b8f8b98; urlcontextresult.py 6ff27b9ae6d749e78b75f2c2f921d9949713c40e |
| URL context call/result delta | urlcontextcalldelta.py ab36b023e619245d790ecb22087036bff6a3ad4c; urlcontextresultdelta.py f3f2f48f311d07ec4fb4e12ec219342c1ca93596 |

Complete calls require id and typed arguments (optional ordered queries or
URLs). Complete result steps require call_id and result array. Incremental
call/result deltas require arguments or result respectively, but do not
require IDs: the enclosing step index carries that linkage. Optional
signature remains opaque and literal in all variants; the SDK's file
convenience is not admitted as a native wire object. Google search_type is
a full call-only open enum (web_search, image_search, enterprise_web_search);
a same-named delta extension remains opaque rather than promoted. Google
search result item contains optional search_suggestions, treated as literal
text/snippet content, not parsed HTML. URL context result item contains
optional literal URL and open status (success, error, paywall, unsafe).
Provider errors/unsafe/paywall observations never trigger retries or network.

Missing/null/empty and false remain distinct, unknown nested extensions and
lexical numbers survive, required values remain structurally checked.
Current coverage 7/7 SSE envelopes, 17/23 Step variants, 22/29 Delta variants,
5/5 common Contents and 6/6 function-result subcontents. The remaining
server-tool families, text annotations and full unary request stay separate.
