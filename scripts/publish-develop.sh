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

check_release() {
  python3 - "$1" "$tag" "${files[@]}" <<'PY_RELEASE'
import json, sys
from pathlib import Path
r=json.loads(Path(sys.argv[1]).read_text())
expected={Path(p).name for p in sys.argv[3:]}
if r["isDraft"] or not r["isPrerelease"] or r["tagName"] != sys.argv[2] or {a["name"] for a in r["assets"]} != expected:
    raise SystemExit("Release is incomplete or unexpected; refusing overwrite")
print(r.get("url") or r["tagName"])
PY_RELEASE
}

# An immutable per-commit prerelease: never reuse a floating tag, overwrite
# assets, or replace an existing published release on a workflow rerun.
release_json="$RUNNER_TEMP/wood-existing-release.json"
if gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json isDraft,isPrerelease,tagName,url,assets > "$release_json" 2>/dev/null; then
  ref=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$tag" --jq '.object.sha')
  [ "$ref" = "$GITHUB_SHA" ] || { echo "Existing release tag mismatch" >&2; exit 2; }
  check_release "$release_json"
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
gh release view "$tag" --repo "$GITHUB_REPOSITORY" --json tagName,url,isDraft,isPrerelease,assets > "$release_json"
check_release "$release_json"
