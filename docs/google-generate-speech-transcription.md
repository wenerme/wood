# GenerateContent audio transcription and speech metadata

Native GenerateContent camelCase (not Interactions) configuration and
observations. AudioTranscriptionConfig 9/9, LanguageHints 1/1, deprecated
LanguageAuto empty extension object, Transcription 7/7, WordInfo 3/3,
SpeechMetadata 2/2 and AudioMetadata 2/2. Exact offsets and language strings,
unknown fields and open uppercase mode values are preserved. Deprecated
languageAuto, nested languageHints and adaptationPhrases are distinct from
current fields; no defaults or migration coercion. Native mode validation
remains separate; no ASR, audio access, recording, voice editing, inference,
speech synthesis or other provider actions are performed.

Pinned Python GenAI 3.12.0 [bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai):
- types.py blob 201fe4dfcb15a11dbc577c56a095e29cb4a3b359:
  declarations of the seven contracts and mode enum.
- models.py blob 67cf8af2f0f8ae9e875679112567252cded5ff72:
  _Part_to_mldev and _Part_to_vertex delegate audioTranscription,
  speechMetadata and audioMetadata unchanged; _GenerateContentConfig_to_mldev
  and _GenerateContentConfig_to_vertex delegate audioTranscriptionConfig.
- _common.py blob b867cfe7a6ed44b84d0aec2eddcd33b08b8c73fc:
  BaseModel camelCase alias generator (to_camel). Native nested field names
  derived from declared SDK fields plus this pinned serializer contract,
  not a claim of independently mapped nested converter branches.

Part and GenerationConfig use these typed fields rather than generic DOM.
The prior modes and independent native DTOs are preserved. Unknown nested
fields round-trip; malformed documented shapes reject structurally.
Dedicated inventory records the precise slice, not API-wide completeness.
