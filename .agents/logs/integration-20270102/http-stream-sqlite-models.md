# Integration verification — 2027-01-02

Base: `1516d22571c92f9f506763ff531b818048a49187`.
Verified source candidate: `e64368c64479675214c46a230a732f791a7b7cb5` (tree `ad1f52ef8dedb5cd2779a6ca2159c943d9510bb4`).
Pinned Blood 0.0.30, Node 26.15.1, Bun 1.5.0, pnpm 12.31.0.

- Full uncached native suite: 1598 picked, executed and passed; zero failed, skipped or refused.
- Frozen dependency resolution, Blood check and lint (0 findings), native Woody and woctl builds passed.
- Node and Bun independent reference suites: 26/26 each; TypeScript check passed.
- Schema inventory and WASM registry checks passed: 159 builds / 160 assertions; 144 historical builds / 145 assertions unchanged.
- SQLite transaction: deterministic generated source comparison and independent Wode/Peggy 800-case oracle (440 accepted); independent native and freestanding WASM consumer executed successfully. Parsing and formatting, not SQL execution.
- Direct native HTTP streaming: actual local loopback server, first body before EOF, cancellation, socket close, exact capacity and overflow, truncation, timeout and no redirect; one dial and zero remaining handles. No real provider requests.
- Anthropic mixed message stream: native regression and independent Wasmtime export returned 1 (zero imports); no live provider or tool execution.
- Google Models: native and pinned SDK mock-fetch reference, explicit cursor/endpoint binding and preserved raw extensions.
- Search schema: independent reference parity, typed/local/dynamic invocation; documented lexical numeric divergence.
- Rebuilt browser module: host suite 37/37; actual woctl loopback check passed.

Hosted CI and develop release are separately verified after main integration; local results do not imply a hosted release.
