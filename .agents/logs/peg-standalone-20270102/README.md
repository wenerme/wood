# Independent generated parser consumption

Exact generator source at b7335c5 (pkg/peg and Woody peg source unchanged
from the previous f04f5f4); Blood 0.0.30; actual release Woody built in the
restored environment. Executed the documented workflow with pinned Peggy
5.1.1 in a fresh external workspace, using distinct absolute grammar
paths in two actual generation calls. Generated source 41,068 bytes,
identical SHA256 140599b4ae44b3ef6f61fc02ef9af26e5f4ed4c00725b077917fc20d469b0946.

The independent workspace member graph is exactly two nodes: standalone
parser (caps[], deps[], no FFI), app (single workspace dependency on the
generated parser, native Env/Stdio). Offline lock, native check, lint0,
native build and actual binary execution passed; no compiler on PATH at
runtime. Package lock remained byte-identical. Peggy oracle 312 exact
observations across explicit document and entry starts plus default, and
nine invalid/limit cases. The first compiler feedback identified catch-all
diagnostics; explicit typed catches in the application template resolved
lint without changing recognition. This is actual action-free grammar
consumption, not general semantic-action compatibility or a throughput
benchmark. See reference.json for independently recorded exact counts.
