#!/usr/bin/env bash
# Called only by the trusted release job of the main push workflow.
set -euo pipefail

[ "${GITHUB_EVENT_NAME:-}" = push ] && [ "${GITHUB_REF:-}" = refs/heads/main ] || {
  echo "Develop releases require a main push" >&2; exit 2;
}
[[ "${GITHUB_SHA:-}" =~ ^[0-9a-f]{40}$ ]] || { echo "Invalid commit" >&2; exit 2; }
[[ "${GITHUB_REPOSITORY:-}" =~ ^[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$ ]] || {
  echo "Invalid repository" >&2; exit 2;
}
[ "$#" -eq 1 ] || { echo "usage: publish-develop.sh VERIFIED_ASSET_DIRECTORY" >&2; exit 2; }

asset_dir="$1"
tag="develop-${GITHUB_SHA}"
short="${GITHUB_SHA:0:12}"
files=(
  "$asset_dir/wood-develop-$short-linux-x86_64.tar.gz"
  "$asset_dir/wood-develop-$short-macos-arm64.tar.gz"
  "$asset_dir/wood-develop-$short-browser-wasm32.tar.gz"
  "$asset_dir/SHA256SUMS"
)
for f in "${files[@]}"; do
  [ -s "$f" ] || { echo "Verified asset missing" >&2; exit 2; }
done

# Read GitHub's stable REST asset metadata, not the version-dependent
# export fields of the runner's gh release view command. A fresh upload
# must match the verified local bytes. A rerun must not compare its new
# build bytes against the existing immutable release (builds may differ).
check_release() {
  local mode="$1"
  gh api "repos/$GITHUB_REPOSITORY/releases/tags/$tag" > "$release_json"
  python3 - "$release_json" "$tag" "$mode" "${files[@]}" <<'PY_RELEASE'
import hashlib, json, re, sys
from pathlib import Path
r=json.loads(Path(sys.argv[1]).read_text())
files={Path(p).name:Path(p) for p in sys.argv[4:]}
mode=sys.argv[3]
assets=r["assets"]
if (r["draft"] or not r["prerelease"] or r["tag_name"] != sys.argv[2]
        or len(assets) != len(files) or {a["name"] for a in assets} != set(files)):
    raise SystemExit("Release is incomplete or unexpected; refusing overwrite")
for a in assets:
    name=a["name"]
    digest=a.get("digest")
    size=a.get("size")
    if (a.get("state") != "uploaded" or type(size) is not int or size <= 0
            or not isinstance(digest, str) or not re.fullmatch(r"sha256:[0-9a-f]{64}", digest)):
        raise SystemExit(f"Release asset upload metadata incomplete: {name}")
    if mode == "created":
        file=files[name]
        local_hash=hashlib.sha256()
        with file.open("rb") as f:
            for chunk in iter(lambda: f.read(1024 * 1024), b""):
                local_hash.update(chunk)
        expected="sha256:"+local_hash.hexdigest()
        if size != file.stat().st_size or digest != expected:
            raise SystemExit(f"Release asset readback does not match verified file: {name}")
print(r.get("html_url") or r["tag_name"])
PY_RELEASE
}

# An immutable per-commit prerelease: never reuse a floating tag, overwrite
# assets, or replace an existing published release on a workflow rerun.
release_json="$RUNNER_TEMP/wood-existing-release.json"
if gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json isDraft,isPrerelease,tagName,url,assets > "$release_json" 2>/dev/null; then
  ref=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$tag" --jq '.object.sha')
  [ "$ref" = "$GITHUB_SHA" ] || { echo "Existing release tag mismatch" >&2; exit 2; }
  check_release retained
  echo "Existing immutable develop release retained: $tag"
  exit 0
fi

notes="Development build of commit $GITHUB_SHA.

Native Linux x86_64 and macOS arm64 CLI binaries (woody, woctl), plus the tested freestanding browser WASM and host files. Verify SHA256SUMS before extraction. This prerelease is not a stable release.

CI: $GITHUB_SERVER_URL/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID"
# Create an explicit lightweight tag at this commit, never an implicit tag
# at main's potentially newer tip. A tag conflict or unexpected API error
# fails closed; existing same-commit tags are safe to reuse.
tag_error="$RUNNER_TEMP/wood-tag-error.txt"
if ref=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$tag" --jq '.object.sha' 2>"$tag_error"); then
  [ "$ref" = "$GITHUB_SHA" ] || { echo "Existing tag mismatch" >&2; exit 2; }
elif grep -q 'HTTP 404' "$tag_error"; then
  gh api --method POST "repos/$GITHUB_REPOSITORY/git/refs" \
    -f "ref=refs/tags/$tag" -f "sha=$GITHUB_SHA" >/dev/null
else
  echo "Could not verify develop tag" >&2; exit 2
fi
[ "$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$tag" --jq '.object.sha')" = "$GITHUB_SHA" ] || exit 2
# gh makes a draft while uploading assets and publishes only after upload.
gh release create "$tag" "${files[@]}" --repo "$GITHUB_REPOSITORY" \
  --verify-tag --title "Develop $short" --notes "$notes" \
  --prerelease --latest=false
check_release created
