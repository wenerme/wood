# Interactions File Search and Maps metadata

Provider-native schemas only. No filesystem activity or file search,
location lookup, actual map query, rendering of widgets, URL fetch, network
request or provider execution. All identifiers, signatures, queries, URLs,
and context tokens are inert literal wire data.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):

| Native contract | Pinned SDK source/blob |
|---|---|
| File Search call/delta | filesearchcallstep.py 23eb957ac2a33720c23001981d0388a3b149a185; filesearchcalldelta.py bf01ef0d3c11078c17b82888b5ddbdd3d41ca687 |
| File Search result step/delta/item | filesearchresultstep.py ea1c0d1255b68c1c3d078b5025c508bd9d7cee1f; filesearchresultdelta.py 445689724ab13d2fdaafa644b59252741d99e9f3; filesearchresult.py 65502fdb9282372f9a22eb5e62e55306a87908e3 |
| Maps call/arguments/delta | googlemapscallstep.py 7c54e99c46a85655d0f1bf3c3b2b358ab34ce6a9; googlemapscallarguments.py 683b72291b8023883eacf70c04e31b7343243cc9; googlemapscalldelta.py f4ace47b489984a57420afc49f569de0a71f180c |
| Maps result step/delta/item | googlemapsresultstep.py fd8b2e9096e0213fa993e9ca944e3d3979459600; googlemapsresultdelta.py 8238183a8a1165c963db6b3bdb1ee351c6c0d982; googlemapsresult.py 10c954ddbd9777fe7fe081262d1ca5b6f7e8a472 |
| Maps place/review | googlemapsresultplaces.py 9ea5959726bd18b3543d02e665d5c1cd6434a631; reviewsnippet.py 456e56f7293ea60c83d69243a7676a4ed7856ed3 |

File Search full call has required id, full result required call_id, each
optional signature. Neither documents payload arrays or arguments on the
full step. File Search call delta only documents signature; File Search
result delta requires result array. Its item has no declared fields in
the pinned SDK, so native empty schema deliberately preserves all object
members as extensions (does not claim fields or invent result fields).

Maps full call requires id but has optional arguments/queries, unlike
Google Search. Maps call delta arguments remain optional; result step
requires call_id and result array, but its delta result array is optional.
All signatures remain literal. Maps result metadata types places and widget
context token, nested place name/id/URL/review_snippets, and review title/id/URL.
No inferred geolocation or lookup, no guessed is_error field. Unknown
provider fields and missing/null/empty are retained independently.

After this slice: 7/7 SSE envelopes, 24/24 Step variants, 29/29 Delta variants,
5/5 common Content variants, 6/6 function result subcontent variants.
The subsequent final wire slice completes remaining step/delta envelopes and text annotations.
