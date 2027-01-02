# Interactions response formats

All four native response format discriminator contracts are now typed:
text (3 fields including discriminator), audio (5), image (7), video (6).
The documented arbitrary dictionary fallback stays opaque and can represent
plain JSON Schema objects including array-valued type. Known native
discriminators take precedence; malformed known fields fail structurally
rather than disappearing into fallback. Known values, future strings,
explicit null, zero and unknown extensions remain distinct.

Reuse the identical image aspect-ratio set and delivery modes. Keep distinct
output MIME enums, video aspect ratio subset, and image output size (includes
8K, unlike deprecated generation ImageConfig). Signed integer metadata and
string duration retain the native forms. Cloud destination URI is inert
metadata, never opened or contacted. No media generation, audio access,
policy application, storage writes or provider calls. Text schema projection
remains optional and does not validate a provider's dialect or schema rules.

Pinned Python GenAI 3.12.0 revision
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- responseformat.py 9734d0216164afbbd2fb5829765febcf7c35b251.
- textresponseformat.py c966ca3da720b98e40fd61502699529c74911426.
- audioresponseformat.py d151a1368cdee8a1ea5844a8dc46996fd2190954.
- imageresponseformat.py d6f7d94b7c77baee28ee8c2c7efcb4a042982103.
- videoresponseformat.py 4e87b23a8dafac6a0d42910af03694e7e93f5343.

This resolves the native response_format variant gap in model create, agent
create and unary resource. Arbitrary provider schema dictionaries remain
losslessly opaque, not falsely reported as universally typed JSON Schema.
Other nested gaps remain independently tracked.
