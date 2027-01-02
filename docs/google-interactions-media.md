# Interactions audio, video and document native schema

Completes the five ordinary Content variants (text/image/audio/video/document)
and corresponding basic media Delta variants without media playback,
generation, decoding, downloading, file access, provider requests or tool
execution. All URIs and encoded bytes are plain wire strings; no MIME or
URI normalization occurs.

Pinned Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
`audiocontent.py` 8d84b949310a1cd013317742e411ba9e51b273fa,
`audiodelta.py` c7aecb27e80dc9729a57da95cf3039ba269c865e;
`videocontent.py` fc163dee07f19a3d061f8555f82c5491b59bc4d5,
`videodelta.py` 30f1cc47460b0df0748788bbd1a525398c996e00;
`documentcontent.py` fc09ded2688508fe87e7badef9cb2f8f3fc0a450,
`documentdelta.py` 67e712f9916a556a36a8bac7ead754e716da739b.

Complete and fragment contracts have distinct field sets. Audio delta's
deprecated rate is retained separately from sample_rate without substitution.
Video delta includes video/jpeg2000 in its pinned known MIME inventory;
complete video treats it as an open unknown MIME rather than declaring it
known. Delta excludes name/processing; document delta excludes resolution
and processing. No SDK-only Base64FileInput.

Processing unions preserve string mode (audio/document static, video
static/agentic/auto) vs static options object and future types explicitly.
Pinned `audiostaticmediaprocessing.py` c486df70b66cbd2d65837d33b8ca664f48dc8a8d,
`staticmediaprocessing.py` bbc8c7edfc506626d42db27eacb23dfc46b8e1cb,
`documentstaticmediaprocessing.py` 9dea6dda24944622ac09b00ac9c17801aa2ca368,
`pageprocessingoptions.py` bfbcec4398a826b7c04d5b7d389a1f3d4fe7835f,
`spreadsheetprocessingoptions.py` 9d58817ded49fe1f27d5c7a9b9f05002e9bc3c23.
Typed static processing retains offset strings, exact numeric fps, typed
open layer lists, page and sheet indices, and opaque A1 range text. Numeric
counts structurally decode nonnegative u64. No duration parsing, range
ordering, capability or format validation. Missing/null/empty and provider
extensions are preserved.

Coverage: 7/7 SSE envelopes, 24/24 Step variants, 29/29 Delta variants,
5/5 common Content variants, 6/6 function-result subcontent variants,
2/2 image annotations, 2/2 completed thought summary types. Audio within
a completed Thought summary remains an unknown variant; streamed summary
delta uses ordinary Content, where audio is typed. Remaining step/delta discriminators and text annotations are covered by the final native wire slice.
