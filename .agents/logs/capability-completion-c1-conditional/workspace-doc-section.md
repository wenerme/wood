## Workspace inspection and trusted local script execution

    woody workspace list --workspace .
    woody workspace inspect --workspace . wood.api.openai
    woody run --dep wood.peg script.blood -- arg
    woody run --dep wood.api.openai --dep wood.api.anthropic --dep wood.lang.miniquery --dep wood.query.doc script.blood -- arg

Workspace inspection emits the pinned Blood compiler's native JSON package
graph or package metadata, without interpreting `package.blood` itself.
Inspection does not grant package access. `run` requires a trusted local
`.blood` source declaring `namespace wood.script` and `pub fn main()`.
Repeat `--dep` to request local public libraries under `pkg/` explicitly.
Compiler metadata resolves their runtime and test dependency closures;
Blood 0.0.30 requires test dependency members even when tests are not run.
Woody preserves package manifests, excludes separately owned nested package
roots unless selected, and refuses external, internal/app/example,
host-capability, FFI, and executable dependencies. Transitive package
placement does not grant the script direct access to them. Generated app
manifest grants only Stdio and Env; no tests are executed.

Compiler selection is `--blood`, `BLOOD_BIN`, bootstrapped local 0.0.30
release, then PATH; actual version is checked. Cache selection is
`--cache-dir`, `BLOOD_CACHE_DIR`, then `$XDG_CACHE_HOME/wood/woody-script` or
`$HOME/.cache/wood/woody-script`. Caches
must be outside the checkout. On supported Linux/macOS hosts the temporary
workspace is created outside the checkout using the system `/tmp` base,
with its isolated HOME, TMPDIR and store. The reusable compiler cache is
kept outside both original and temporary checkout boundaries. The package graph and package
capabilities are checked again after staging, then Blood resolves the
staged lock offline and executes the script with stdin/stdout/stderr
inherited and its exit status returned. The original checkout and lock
are not edited; staged paths are temporary. Only a small allowlist of
compiler environment variables is inherited. Bounded source copying and
metadata inspection are practical isolation guards, not a security sandbox.
Do not run untrusted local scripts or use this feature as an arbitrary
remote execution service. Concurrent edits to the original trusted source
are not a transactional snapshot; rerun after edits if staging detects a
metadata change.
