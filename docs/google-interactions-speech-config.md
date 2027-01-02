# Interactions audio and speech configuration

Native inert audio and speech metadata. AudioConfig 7/7 fields, AudioStream
1/1, StandbyConfig 1/1, SpeechConfig 3/3, SpeakerConfig 2/2. InputStream
retains string/object/array; speech config retains speaker-options object
or list of speech configurations. Open native sensitivity, VAD and text
normalization selectors retain unfamiliar values. Integer metadata is
signed i64, with structural rather than provider-specific range checks.
Missing, null, explicit zero and empty lists remain distinct. No audio
access, speech synthesis, voice selection execution, proactivity, recording,
or provider connections.

Pinned Python GenAI 3.12.0 revision
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- audioconfig.py ddecb6f81ea1574f9c6cf5dc3e8567b446fc66bb.
- audiostream.py a88ce45cfe4c98a5170f5cdccfd1f975a988e9ac.
- standbyconfig.py 4e7fbdd4c2ad5ef04263921924985da39d4d25c1.
- speechconfig.py b3251a184b176e351bfd72019e9b950f7f414a42.
- speakerconfig.py 9f83dd7bb1d169404dd55f0cfe2250b4b4940dc4.

ModelGenerationConfig now has 13/15 root fields typed, with image and video
configuration nested shapes still opaque. Existing raw known-field object
helpers for speech are superseded by typed codecs; unrelated extensions
remain preserved. No SDK defaults are synthesized.
