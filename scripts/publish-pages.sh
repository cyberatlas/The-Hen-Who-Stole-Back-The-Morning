#!/usr/bin/env bash
# Puts a build on the gh-pages branch without touching what else is there.
#
#   publish-pages.sh site <build-dir>         the public game, at the root
#   publish-pages.sh preview <name> <build>   one preview, at pr-preview/<name>/
#   publish-pages.sh report <name> <file>     only how its tests went, as tests.json
#   publish-pages.sh remove <name>            delete one preview
#
# PAGES_REMOTE is the repository to push to.
set -euo pipefail

mode=$1
remote=${PAGES_REMOTE:?set PAGES_REMOTE}

case $mode in
  site) source=$(realpath "$2") ;;
  preview) name=$2; source=$(realpath "$3") ;;
  report) name=$2; source=$(realpath "$3") ;;
  remove) name=$2 ;;
  *) echo "unknown mode: $mode" >&2; exit 2 ;;
esac
if [[ $mode != site && ! $name =~ ^pr-[0-9]+$ ]]; then
  echo "bad preview name: $name" >&2
  exit 2
fi

# Another run may push between our fetch and our push, so try again from fresh.
for attempt in 1 2 3 4 5; do
  work=$(mktemp -d)
  git -C "$work" init -q
  git -C "$work" config user.name "github-actions[bot]"
  git -C "$work" config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git -C "$work" remote add origin "$remote"
  found=0
  git -C "$work" ls-remote --exit-code --heads origin gh-pages >/dev/null || found=$?
  if [[ $found == 0 ]]; then
    git -C "$work" fetch -q --depth 1 origin gh-pages
    git -C "$work" checkout -q -b gh-pages FETCH_HEAD
  elif [[ $found == 2 ]]; then
    git -C "$work" checkout -q --orphan gh-pages
  else
    echo "could not reach the repository" >&2
    exit "$found"
  fi

  case $mode in
    site)
      find "$work" -mindepth 1 -maxdepth 1 ! -name .git ! -name pr-preview -exec rm -rf {} +
      cp -R "$source"/. "$work"/
      ;;
    preview)
      rm -rf "$work/pr-preview/$name"
      mkdir -p "$work/pr-preview/$name"
      cp -R "$source"/. "$work/pr-preview/$name"/
      ;;
    report)
      # Its preview may be gone by now.
      [[ -d $work/pr-preview/$name ]] || { echo "no such preview"; exit 0; }
      cp "$source" "$work/pr-preview/$name/tests.json"
      ;;
    remove)
      rm -rf "$work/pr-preview/$name"
      ;;
  esac
  # Serve the files as they are, without GitHub's site generator.
  touch "$work/.nojekyll"

  git -C "$work" add -A
  if git -C "$work" diff --cached --quiet; then
    echo "nothing to publish"
    exit 0
  fi
  git -C "$work" commit -q -m "Publish: $mode ${name:-}"
  if git -C "$work" push -q origin gh-pages; then
    exit 0
  fi
  echo "push rejected, attempt $attempt" >&2
  sleep $((attempt * 3))
done
exit 1
