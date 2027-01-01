# Explicit lexical label semantic hooks (narrow verified subset)

The original action-free generation APIs and bound v1 parser remain
unchanged. V2 is a separate API, `generate_scoped_bound_parser(g,namespace,starts,bindings)`,
with `ScopedHookBinding{binding:HookBinding,labels:Vec<Vec<u16>>}` and
`decode_scoped_hook_manifest(text)`. The manifest version is 2 and
requires an exact ordered `labels` list per site; see bindings.json.
V1 manifests cannot be decoded as V2 or vice versa. Each binding
still validates exact byte span, opaque source body, kind, and
restricted hook identifier against the actual grammar.

Only direct named labels in an action's immediate sequence (or a single
named child) are exported to the action hook. Uniquely owned anonymous
local plucks within a direct labeled group/repetition are captured locally;
they do not export extra labels. Direct predicates and supported inherited
predicates in an unlabeled direct action child's uniquely owned
sequence/choice/group access exactly the preceding lexical label prefix.
Predicates consume no input and see no later labels; rule references
isolate scope. Direct action pluck, nested named labels, unsupported
nested actions/predicate paths, ambiguous or shared ownership, duplicate
labels, initializers, imports and dynamic/host-code repetition bounds are
explicit errors. This is not full Peggy lexical environment semantics.

Generated `NamedCapture{name:Vec<u16>,value:Capture}` owns each named
value. Actions receive `fn hook(input:Vec<u16>,start:u64,end:u64,move
labels:Vec<NamedCapture>)->Option<Capture>`. Predicates receive
`fn hook(input:Vec<u16>,position:u64,labels:Vec<NamedCapture>)->bool`
and borrow the current prefix (no value-tree cloning). Unnamed child
results are discarded using recognition; the action does not receive
an aggregate child value in this API. V1 remains available for that
contract. Input positions are UTF-16 units. Returned None becomes
typed SemanticHookFailed, not a normal parse rejection, including in
recognition, ordered choice and text captures. Predicate false is an
ordinary parse failure; negative predicates invert the boolean.
Hooks are trusted separately compiled application code, never evaluated
from opaque grammar text. The example is caps:[]; generated resource
budgets do not bound arbitrary trusted hook implementation complexity.

The fixture uses direct left/right labels for addition, multiplication
guarded by a previously captured even left operand, subtraction guarded by
a nonzero prior left operand, and a single named action. Independent
number rule actions return native integer values from consumed spans.
The hash-pinned Peggy 5.1.1 reference executes only this pre-reviewed
fixture, never external/user-supplied grammar code. Fault injections are
tested separately as host-specific behavior.

Pinned upstream reference b4014fd62ce8ba46866bb19a648b09fceb91f8cd,
lib/compiler/passes/generate-bytecode.js: action, sequence, labeled,
buildSemanticPredicate; report-duplicate-labels.js and incorrect-pluck.
Ordinary lexical environments inside nested choices/groups and complete
JS runtime semantics are intentionally not implemented.

Run `tools/peg-scoped/verify.sh /path/to/scratch` with Blood 0.0.30
and Wasmtime. The probe receives grammar bytes, a NUL delimiter, then
the separately authored V2 JSON manifest (fixture-specific framing).
Optional reference verification:
`PEGGY_MODULE=/path/to/peggy node tools/peg-scoped/oracle.cjs`.


The later [local pluck fixture](../peg-wode-logic/README.md) extends scoped
admission only for anonymous local picks in uniquely owned direct named
grouped or repeated captures. Direct action pluck and unsupported nested
labels remain errors; this original fixture is unchanged.
