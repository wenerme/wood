# Develop artifacts and integration verification

Base main b7335c5 (Ubuntu full Actions53286803103 success including actual
reference and Chromium; macOS queued job cancelled before execution, not
successful). Combined new source under independent verified WIP; Blood
0.0.30, actual Clang19/LLD/Wasmtime. Native check, lint0, uncached native
1537/1537 after D2 integration. Fresh woody/woctl build, actual selected
req-declaration WASM return1, rebuilt browser WASM with actual host37/37.
Registry152 build/153 assertions, historical144/145 trace unchanged.

CI downloadable asset workflow source uses pinned official upload-artifact
v7.0.2 cf430e030ddbb5b0abf93d22962f4752f3646cd9 and download-artifact v8.0.2
9000827ccba6bdab643e8b6fd33ac0654aef8333; actual pinned action.yml inputs
checked. YAML parsed with PyYAML, shell syntax passed. Standard-library
packaging + fake gh publish tests 6/6, including PR refusal, wrong tag,
no overwrite, deterministic archive, hash/identity and duplicate checks.
Actual locally built Linux native and browser archives (test packaging,
not published artifacts) 1,900,452 and 430,667 bytes, respectively.
Manifest/contents/hash and executable modes verified. No credentials,
caches or unrelated output. Real hosted workflow upload/release must
still be observed before claiming downloadable public assets; no local
release publication was attempted.

Independent parser external workspace verified as separate receipt; final
local discovery/default pin route also built successfully. Under
concurrent compilation the Node spawnSync oracle could hit EPIPE when the
child correctly rejected flags before consuming stdin. Fixed the test
harness to feed file-backed stdin for differential oracle cases, not to
suppress errors; real shell pipe tests retained. Actual 312+9 rerun against
the freshly built external binary produced byte-identical expected
receipt. Hosted Linux now includes independent generated parser gate.

Benchmark exact b7335c5 current Node26/Bun1.5 five runtimes preflight and
2,128 samples both orders verified. Final checker output byte-identical
tracked summary. See tools/miniquery-public-profile/cross-host.md and
receipts/cross-host-b7335c5. No general PEG or browser speed claim.
