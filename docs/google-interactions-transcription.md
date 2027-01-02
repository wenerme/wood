# Interactions live transcription configuration metadata

Native typed transcription configuration covers all seven fields, two known
mode object variants plus two string shorthand forms, and both proactivity
fields. Missing, null, explicit false, empty lists, legacy and current names
remain distinct. Unknown mode strings and objects preserve wire semantics.
No actual audio access, speech generation, automatic editing, proactive
execution, tool activity or provider calls are implemented.

Pinned Python GenAI 3.12.0 revision
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- transcriptionconfig.py 2d6c989bbedca658486f269cacb1edaa543bf002.
- transcriptionmode.py 046b7975e031fae591a23417dd55511a5bfa4440.
- smarttranscriptionmode.py 9185e383f8bd7172dc3556f0b8723799acaa9495.
- verbatimtranscriptionmode.py bac7426201992d5bb29fca60e8d2c9b06f656af0.
- proactivityconfig.py 4097b2510dbe06285524b165aca18c4c0d48c3cd.

GenerationConfig now has 11 of 15 root fields with typed nested representation;
audio, image, speech and video generation options remain explicitly opaque.
No provider validity, language detection or transcription claims are made.
