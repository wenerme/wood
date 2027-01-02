# Develop release post-upload readback

Existing release pipeline verified official pinned upload/download action
metadata and gh release semantics; initial real hosted run is tracked
separately. This change strengthens read-only publication verification:
REST release asset metadata must contain exactly the intended names,
nonempty size, uploaded state and SHA256 digest. Fresh upload requires
matching actual local byte count and digest; a rerun retains an existing
same-SHA prerelease without replacing assets just because a rebuilt
binary differs. Failed draft/incomplete metadata remains fail-closed.
This is a workflow immutability policy, not a claim that repository
immutable-release settings are enabled.

Actual offline mocked gh and packaging tests 9/9 passed; includes wrong
tag and PR denial, new digest/size/state mismatch, rerun changed rebuild,
missing digest and failed draft. No real release call executed locally.
