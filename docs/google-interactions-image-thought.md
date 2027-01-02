# Interactions native images and thought summaries

A focused image/continuation schema slice, not image synthesis, media decoding,
resource fetching, signature verification, provider calls, or model execution.
Pinned Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):

* `imagecontent.py` blob `417355da76505660032f7f96a60439bd8de279b9`,
  `imagedelta.py` blob `c98003249cd83d093690a00b7b7847af028a3dba`.
  Complete image includes annotations; fragment does not. Both share data
  (literal base64 string), MIME, resolution and URI. SDK Base64FileInput
  convenience is not the native wire type. Open enums retain 8 image MIME
  spellings and 4 resolution levels plus unknown values.
* `imageannotation.py` blob `b555c7ff36988ce91155be8aa44537b089c76c58`,
  `imagemetadata.py` blob `0f94efeb3cbd8d4f48bf78c6a72e915d429fba41`,
  `imageurlcitation.py` blob `55ded39b893ad31e54a4f03c7435d7babf1b929a`,
  `imageannotationdelta.py` blob `1f093d97474109521f5b2cedeb6bad10212ef075`.
  Both annotated variants typed: metadata (open base_image/mask reference)
  and URL citation (image_url, title, url). No text citation offsets.
  The distinct image_annotation_delta uses that same annotation list.
* `thoughtstep.py` blob `6aaf6846924b53249dc867693aae02344431fbfd`,
  `thoughtsummarycontent.py` blob `505c4f19124716a7f65b8bc78bbb27c8b7de9479`,
  `thoughtsummarydelta.py` blob `5ff07513a7f1f8728f5c808dfecf76596bcae383`.
  Full thought carries optional signature and summary array of **text or
  image**, independently typed with an open unknown variant. A streamed
  thought_summary delta instead uses ordinary Content (all provider media
  variants). Keep these distinct despite shared text/image DTOs.

Official wire examples: [Interactions streaming](https://ai.google.dev/gemini-api/docs/streaming).
No semantic validation of raw base64, URI, or signature. The values and
unknown nested extensions are preserved. Known malformed structure is
rejected; unknown variants are explicit and may not impersonate known ones.
Coverage: 7/7 SSE envelopes, 24/24 Step variants, 29/29 Delta variants,
5/5 common Content variants, 6/6 function-result subcontent variants,
2/2 image annotation variants, 2/2 completed summary content variants.
Audio/video/document are covered by the later native media slice. Text annotation variants are covered by the later final wire slice.
