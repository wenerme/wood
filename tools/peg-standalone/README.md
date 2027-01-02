# Generated parser as an external application dependency

This is a small, real developer workflow, not another checked-in generated
parser snapshot. Its trusted, action-free grammar recognizes an ordered
configuration assignment list. For example:

```text
name="hello world"; count=42
path=home-dir
message="雪😀"
```

Quoted values have literal content (no host-language evaluation and no escape
processing). Entries are separated by a semicolon, LF or CRLF. Final line
endings are allowed; an empty document, blank entries and a trailing semicolon
are rejected. Repeated keys
are retained as separate ordered entries rather than overwritten. The
`document` start parses a list; `entry` parses one assignment. The host reads
UTF-8 stdin, projects the public generated capture into typed assignments and
emits a JSON array of `{key,value}` objects.

## Actual workflow

Install the pinned Blood 0.0.30 and the normal native build prerequisites.
Build Woody in Wood, then provide an existing scratch directory **outside**
the Wood checkout. An external compiler cache can be selected using
`BLOOD_CACHE_DIR`; the normal compiler discovery is used by default.

```sh
just build-woody
mkdir -p /tmp/wood-assignment-demo
./tools/peg-standalone/verify.sh /tmp/wood-assignment-demo
# Optional reference: pnpm install --frozen-lockfile --ignore-scripts first.
./tools/peg-standalone/verify.sh /tmp/wood-assignment-demo --reference
```

`WOOD_WOODY_BINARY` and `BLOOD_BIN` can supply explicit executables. The normal
path has no Node.js or Peggy dependency. Optional reference verification
requires the pinned Peggy 5.1.1 development dependency, or a trusted pinned
installation selected with `PEGGY_MODULE`.

The script retains a fresh temporary workspace and artifacts for inspection:

1. Copy only this grammar and application template into the external
   workspace. Invoke the actual Woody executable twice:

   ```sh
   woody peg generate assignments.peggy --target blood --capture \
       --namespace-name standalone.assignments \
       --start-rule document --start-rule entry > parser/generated.blood
   ```

   Compare the two emitted sources byte-for-byte from different absolute grammar paths. No handwritten generated
   source is substituted.

2. Create a two-member Blood workspace. `standalone.assignments` has
   `caps:[]`, `deps:[]`, no test dependencies and no FFI. The independently
   authored application has exactly one dependency, the generated parser,
   and uses only Stdio/Env for its host input/output. No Wood package or
   parser generator is copied into the workspace.
3. Resolve the package lock offline, inspect the native compiler's actual
   graph and package metadata, check/lint, then frozen-build the new native
   executable. Preserve the lock unchanged.
4. Execute the built application with actual stdin and a PATH that cannot
   locate Woody, Blood, Node or Peggy. For example, from the retained path:

   ```sh
   printf '%s' 'name="hello world";count=42' | artifacts/assignments
   # [{"key":"name","value":"hello world"},{"key":"count","value":"42"}]

   printf '%s' 'name="雪😀"' | artifacts/assignments entry
   # [{"key":"name","value":"雪😀"}]

   printf '%s' 'name=' | artifacts/assignments
   # stderr: {"kind":"syntax-rejected"}, exit 2

   printf '%s' 'name=x' | artifacts/assignments document 0
   # stderr: {"kind":"step-limit"}, exit 3
   ```

   Optional positional limits after the start rule are max_steps, max_depth
   and max_input_units, bounded by the generated parser. This host also caps
   raw UTF-8 input to 64 KiB. Invalid UTF-8, start and limit requests have
   distinct diagnostics. Syntax rejection is not a resource fault. The
   generated parser does not yet reconstruct Peggy's expected-token or source
   location diagnostics.

5. With `--reference`, the separate development oracle verifies exact Peggy
   5.1.1 source blobs, checks the grammar identity and action-free AST before
   compiling only this trusted grammar, and compares actual standalone CLI
   results to Peggy's independently projected values over both allowed start
   rules and the default. It also checks the actual graph/capability boundary
   and resource/invalid-input controls. It does not execute arbitrary user
   grammar actions, infer broader PEG compatibility, or measure throughput.

This demonstrates the generated parser is a reusable native dependency, not
an application that needs the grammar compiler at runtime. It does not claim
a general sandbox, complete Peggy compatibility, or deep grammar performance.
