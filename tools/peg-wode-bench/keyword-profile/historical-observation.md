# Historical execution observations (raw artifacts lost)

Before the 2027-01-02 environment reset, exact candidate sources
(the same regenerated manifest SHA
`43d7506ae6775561a89190e9f4a26a72e0480bb4c3c812ba5c0ea7ac0cc6279e`)
were actually verified on the Wood 423f1298 baseline. Tool-reported
results at that time were:

- Blood 0.0.30 check/lint exit 0, zero candidate lint findings; public
  MiniQuery 25/25, typed and native-format importers 1/1 each, seven
  generated fixtures 14/14: 41 native tests.
- Seven independent Peggy 5.1.1 checks against pinned Wode revision
  52f5cf44: Value 481, Wrapper 376, Values 1017, Alias/Exprs 692,
  Expr 327, Main/QueryExpr 566, Full 175: 3,634 overlapping oracle rows.
- Nine relevant freestanding WASM builds: imports 0, Wasmtime invoke 1.
- Both scratch-native metered executables passed their 301-row exact
  preflight and resource checks and emitted 1,830 byte-identical rows
  each. Historical raw SHA
  `746d119bbe69cfe86843f404e5e121e33fe81655a6f7979144c0c89d5eeaf2ad`
  and recomputed summary SHA
  `62a3c86e2008b49af82a984f9772e21202782c4f89e9af373c8954d0befb3a19`.
  The scratch meter had three lint advisories (two large Copy structs,
  one shadowed parameter), but lint/check/build/execution exited zero.

Reported per capture-path selected cohorts (recognition had identical
keyword counters):

| Group | Cases | Calls | UTF16 units | Length eligible | Hits |
|---|---:|---:|---:|---:|---:|
| Mixed | 283 | 714 | 1277 | 142 | 124 |
| Accepted | 242 | 613 | 1068 | 106 | 88 |
| Realistic | 6 | 50 | 248 | 38 | 4 |
| Long accepted | 6 | 270 | 911 | 270 | 3 |

All labels were valid, non-ASCII count zero. These are semantic site
counts rather than measured allocations or throughput.

The subsequent cloud reset deleted the transient artifacts before they
could be archived. These values are historical tool observations only,
not a currently reproducible raw receipt. Source recovery regenerated
the exact candidate manifest; fresh runtime verification is required.
An uninstrumented native A/B build was interrupted by environment reset,
so **no keyword timing result exists**.
