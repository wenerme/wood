# C1 combined integration receipt

Exact candidate `a49d5c025dee77a8817b49203533cee1ae5a70e4`,
tree `60c7f5c80105abc5c3b79efdec856d0ca28c4227` (base main
`ada279e`, compiled with Blood 0.0.30).

Combined actual root validation:

- Frozen check and lint pass; native 1,476/1,476 with verdict cache off;
  five frozen dependencies verified.
- `just build-woody`; `just miniquery-cli-reference <pinned-wode>`
  executed the actual final Woody binary: 283 Main inputs, 240 exact AST,
  41 expected rejections, 2 nontransportable isolated raw UTF16 inputs,
  239 exact formatter outputs and 1 explicit refusal. All 180 scalar and
  180 predicate reference results pass. Legacy defaults remain unchanged.
- `./scripts/test-woody-script.sh` actually passed against the same Woody
  binary: explicit multi-package OpenAI/Anthropic/MiniQuery/doc composition,
  original stdin/stdout/argv/exit-7 behavior, explicit nested member admission,
  transitive direct-access and host/external/internal/duplicate refusal,
  workspace metadata inspection, lock/workspace/manifest exact preservation.
- Compiler PATH fallback, default external XDG cache, explicit cache-inside/
  symlink-to-checkout refused without creating a directory.

Initial combined host-gate failure exposed the pinned compiler's checkout
cache placement rule in an environment with a surrounding /tmp Git marker.
The final implementation uses caller cache discovery outside the checkout
and a separately isolated temporary build/store. The same extended script
then passed. No actual provider calls and no claims of an OS security
sandbox. Native script compilation remains a trusted local activity.

This combined receipt is separate from the scoped MiniQuery and workspace
agent receipts; the actual native and reference commands above were rerun
at the integrated source boundary. Hosted CI remains a per-commit external
gate.
