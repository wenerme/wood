# Capability Completion audit — 2027-01-02

Source audit: candidate `79a8d410` (exact verified repository source, after
`a658c18` owner review). Main was `bbb0327` at audit time. The following
observations are a dated baseline, not live main/CI status.

- `scripts/wood`: 495 lines, 57,674 bytes, 148 explicit `blood build`
  statements. Exact WASM inventory: 143 direct target builds plus one
  woctl-browser host-only build, 145 Wasmtime invocations (retry has three;
  WASI stdout and zero-result controls are distinct). The C2 migration must
  compare exact ordered commands and failures before removing duplication.
- 39 public package manifests; 161 example package manifests. Counts indicate
  maintenance surface, not completion.
- `apps/woody/query.blood` 109 lines. It still uses the handwritten MiniQuery
  frontend for CLI fmt/eval while generated syntax AST APIs exist. C1 must
  expose the generated frontend explicitly and preserve default until parity.
- `apps/woody/script_run.blood` 151 lines / 8,127 bytes: hard-coded pure
  dependency list; no public workspace resolver yet. Official Blood metadata
  is the preferred solution.
- Existing reference dev environment includes pinned Bash/Python, pnpm,
  Node, Bun, Vitest and Playwright. Local pure library development does not
  require a JavaScript or Python runtime. The root reference suite is small
  compared with the existing independent pinned oracle corpus.
- Prior README and roadmap focused on initial slices, misstated provider
  and PEG scope, and referenced a legacy wood executable. Updated guides
  separate current scope and next work. Preserve complete earlier context
  in Git history, ADRs and the specific reference receipts.

## Hosted verification baseline

Actual successful jobs for main `a658c18`, [run 53278625235](https://github.com/wenerme/wood/actions/runs/53278625235).
Derived from runner timestamps, not local wall-clock impressions. Both used
restored public toolchain and compiler-object caches; this is not a controlled
cold/warm comparison.

| Measured interval | Ubuntu | macOS |
|---|---:|---:|
| runner first/last log line | 12m53s | 13m28s |
| clean verification step start → check completion | 20s | 25s |
| lint completion → all 1,428 Native tests complete | 97s | 268s |
| first native build completion → last WASM build completion | 9m04s | 6m55s |
| clean verification start → WASM host checks complete | 11m46s | 12m29s |

Both logs report 141 successful artifact build lines for that historical
revision. Ubuntu additionally ran native script composition, JS host parity,
pinned reference Vitest (3 files/8 tests twice), and real Chromium integration.
Those Linux-only steps are intentionally skipped on macOS; platform success
does not mean identical browser scope. The cached baseline demonstrates why
repeated WASM compilation warrants careful consolidation; no assertion that
all invocations are redundant. Capture a controlled cold/warm comparison once
the new registry is available.

## Executed usage baseline

On the audited source, the actual pinned native executables were built and
these offline commands executed: retry-delay 3 returned 2000, api-info
openai-responses listed native endpoint bindings, the chat-request fixture
round-tripped, Document Query sample age >= 18 returned true, the legacy
MiniQuery formatter normalized age == +018.0 to age = 18 and predicate
evaluation returned true, woctl type-list selected builtin.retry, and
validate-config accepted the explicit positive sample. This is baseline
functionality; generated frontend and general script/workspace integration
are the next acceptance gates.

## C2 registry migration evidence

Exact historical 79a8 source: old and registry runners produced identical ordered
144 build and 145 invocation argument vectors through fake tools, including
retry multi-argument, WASI stdout, expected-zero and host-only cases. The actual
registry built all 144 targets and executed 145 host assertions successfully
(with frozen lock and partially warm object cache, BLOOD_JOBS=2; 987.617s wall).
The script shrank from 57,674 to 18,960 bytes. Its immutable baseline subset
proof protects the old contract while the current manifest/package audit
requires newly added export-bearing examples. Integrated registry with three
new targets reports 147 builds and 148 assertions, preserving the historical
trace. This is equivalence evidence, not a timing speedup claim.
