#!/usr/bin/env bash
set -euo pipefail
: "${GITHUB_TOKEN:?}"
: "${GITHUB_REPOSITORY:?}"
: "${GITHUB_WORKSPACE:?}"

if [ ! -d "${GITHUB_WORKSPACE}/out" ]; then
  echo "missing out/" >&2
  exit 1
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

git init -b gh-pages "$work" >/dev/null
cp -a "${GITHUB_WORKSPACE}/out/." "$work/"
touch "${work}/.nojekyll"

git -C "$work" add -A
if git -C "$work" diff --cached --quiet; then
  echo "no site changes"
  exit 0
fi

git -C "$work" \
  -c user.name="github-actions[bot]" \
  -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit -m "snapshot $(date -u +%Y-%m-%dT%H:%MZ)" >/dev/null

# Git ignores a generic http.extraHeader on github.com and then asks for a
# username. Match actions/checkout: URL-scoped basic auth.
export GIT_TERMINAL_PROMPT=0
auth="$(printf "x-access-token:%s" "${GITHUB_TOKEN}" | base64 | tr -d '\n')"
git -C "$work" \
  -c "http.https://github.com/.extraheader=AUTHORIZATION: basic ${auth}" \
  push --force "https://github.com/${GITHUB_REPOSITORY}.git" HEAD:gh-pages
echo "published gh-pages"
