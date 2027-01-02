# Downloadable development builds

A successful platform build publishes a GitHub Actions artifact, even
if a subsequent independent Linux reference/browser gate fails.
The artifact is associated with its exact commit and run and expires
after 30 days. Always check the workflow conclusion when evaluating
a particular build.

After *both* Linux and macOS complete the full CI matrix, a main-push-only
job verifies those same run's artifacts and creates a non-stable,
immutable prerelease `develop-<full-commit-SHA>`. Use the
[Releases page](https://github.com/wenerme/wood/releases) or the
[Actions runs](https://github.com/wenerme/wood/actions); neither stable
release tags nor the latest stable designation are changed. Re-running a
commit can refresh its per-run artifact, but cannot overwrite a published
prerelease. This is the workflow's no-overwrite contract, not a claim
that GitHub's separate immutable-release repository setting is enabled.
A partial draft left by failed asset upload is refused, not automatically
repaired or deleted. Pull requests and manually dispatched runs can produce
artifacts, never publish releases. The release job alone gets contents
write permission; checkout does not persist credentials.

| Archive suffix | Contents |
|---|---|
| `linux-x86_64.tar.gz` | Native woody and woctl for hosted Linux x86_64 |
| `macos-arm64.tar.gz` | Native woody and woctl for Apple Silicon |
| `browser-wasm32.tar.gz` | Tested freestanding woctl WASM + matching browser HTML/ES modules |

All archives include LICENSE and BUILD.json with exact commit, workflow
run ID, compiler identity and individual file SHA256 values. Each Actions
artifact includes its archive-specific SHA256 file. The prerelease also
contains a common SHA256SUMS file. There are no compiler caches, npm
dependencies, credentials, private configuration, logs or unrelated
temporary files in these packages.

Download the archive appropriate for your system and SHA256SUMS, then
verify it:

```sh
# Linux:
sha256sum --ignore-missing -c SHA256SUMS
# macOS (choose the exact archive name from SHA256SUMS):
shasum -a 256 wood-develop-<short-sha>-macos-arm64.tar.gz
# Compare the printed hash to its corresponding SHA256SUMS entry.
tar -xzf wood-develop-<short-sha>-macos-arm64.tar.gz
./woody --help
./woctl --help
```

These are developer builds, not signed/notarized production binaries.
Native platform requirements still apply. No guarantee of Linux ARM64,
macOS Intel or Windows is implied.

For the portable browser example, verify and extract the browser archive
into a separate directory, then start a local static server:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000 and select the included woctl-browser.wasm.
The example has the same explicit host and remote-fixture limitations as
the repository browser tests; it is not a live hosted service.

The packaging contract is a small Python standard-library script; it
does not rebuild binaries. Its tests cover exact allowlisted files,
executable modes, deterministic packaging, duplicate/missing archives,
checksum and workflow-run mismatches. GitHub's pinned artifact actions
also verify transport digests. The release job recomputes every archive
and member digest before publication, requires both platform artifacts,
and binds the lightweight tag to the full commit before upload. After a
fresh publish it checks GitHub's release-asset state, size and SHA256 digest
against the local verified files. On rerun, complete uploaded asset metadata
is required but earlier published bytes are retained even if a rebuild differs.
A missing digest or failed readback reports a failed job without silently
changing the publication; the release is not repaired or deleted by automation.
