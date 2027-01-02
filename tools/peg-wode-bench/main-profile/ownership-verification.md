# MiniQuery ownership-only chain fold candidate

Against exact 7c5496a5e57582a79f467d3f7226d8dad1749431 and pinned Blood
0.0.30 #b47e811c. Only canonical Main/Expr/Full lexical hook chain blocks
and production Main namespace-only copy changed, not grammar, manifests,
generated Capture functions, typed AST, resource limits, or evaluator.

The pinned Wode OrExpr/AndExpr tails have one canonical operator, even
with aliases; arithmetic tails are left-associated. Move ordered labels
out, drain owned tail captures, detach the existing same-op logical left
children once, append each right child in order. Empty tail returns head,
not a clone. Right-nested groups are not flattened. Arithmetic fold
remains exactly ordered. This removes the explicit repeated
children.clone, head clone and per-tail right clone (three source sites
to zero). Chain block source grows 1826 to 2943 bytes; whole hooks
18143 to 19260 bytes. Because Blood's implicit recursive enum moves may
copy tails, this is source-level clone elimination, not proof of heap or
runtime allocation savings. Do not infer throughput from semantic tests.

Native check, lint0, public typed package 10/10, importer 1/1,
Expr/Main/Full each 2/2. Independently regenerated pinned Wode/Peggy
expected fixtures --check all pass (327 Expr + 566 Main + 175 Full =
1,068 cases); cmp generated/expected/oracle/tests/package bytes unchanged.
Production hooks remain exact Main hooks with namespace only changed.
All four freestanding release verification modules ran in Wasmtime
52.0.1 and Node with no imports and invocation=1:

| Module | Bytes | SHA-256 |
|---|---:|---|
| public typed importer | 323261 | 31dab7b05e081a3585efd18c44b1a32d3df6280c82c55970edee17fb1a964a79 |
| Expr | 649618 | db74da4f5dcb76030b5f90369691bd261acee5ede03c530448dc98e970c84683 |
| Main | 594256 | e2506ea32d62e310c0774c6d5f2de93030350d3f1057e98a81850354f465a0b0 |
| Full | 380089 | 59648924a00517b00ed2982f74ad51ff3848666d12e273643bc0cbfb7f150191 |

Golden verification modules include large fixtures; these sizes are not
pure parser sizes. No performance timings were executed in this lane.
Benchmark baseline vs exact ownership variant under a quiet slot using
the independent existing Main corpus and instrumented clone counters.
Depth-expansion and metered construction are separate experiments and
must not be combined into this ownership-only proof.

Additional independent pinned parser.js shape controls passed Native
(2/2): 512 ordered OR leaves, 128 left-associated arithmetic operators,
and low grammar step budget refusal. These are correctness/work-limit
controls, not performance timings or proof of a new hook work meter.
