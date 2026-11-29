#!/usr/bin/env bash
set -u
# Stay under the 360-minute job cap; each cycle is poll + build + ~4 min sleep.
END=$((SECONDS + 330 * 60))
i=0
while [ "$SECONDS" -lt "$END" ]; do
  i=$((i + 1))
  echo "::group::poll ${i} $(date -u +%Y-%m-%dT%H:%MZ)"
  if (
    set -e
    npx tsx scripts/write-snapshot.ts
    npx next build
    bash scripts/publish-gh-pages.sh
  ); then
    echo "ok iteration ${i}"
  else
    echo "iteration ${i} failed; retrying after sleep"
  fi
  echo "::endgroup::"
  remaining=$((END - SECONDS))
  if [ "$remaining" -lt 90 ]; then
    break
  fi
  sleep 240
done
