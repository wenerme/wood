### Changed-package selection

`woody workspace affected --path pkg/api/openai/chat/request.blood --path pkg/api/anthropic/messages/request.blood` emits versioned JSON with `mode`, `direct`, `affected` and `global_paths`. It reads the pinned compiler's native workspace graph, uses the nearest nested package directory as each file's owner, and includes transitive consumers through both runtime and test dependency edges. Package names remain in native graph order.

Supply the **complete** list of changed paths, including both the deleted and added paths for renames and the old path for a deletion. Paths are repository-relative, not filesystem probes; no Git invocation or implicit diff base is used. An empty CLI path list, absolute path, dot component or ambiguous separator is invalid.

Changes to any `package.blood`, or paths not owned by a current package (including the workspace manifest, lock file, CI, repository-wide scripts or fixtures), widen the result to `mode: "all"`, with every current workspace member in `affected`. A pure package-local change returns `mode: "packages"`. This is conservative package selection, not a guarantee that every non-package-specific verification is redundant: repository-level gates, reference fixtures and independent WASM/build checks remain necessary. No verification coverage is reduced by this command.
