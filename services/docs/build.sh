#!/bin/sh
set -eu

# Hextra fetches search and diagram scripts during the build.
for attempt in 1 2 3; do
  if output=$(hugo --gc --minify "$@" 2>&1); then
    printf '%s\n' "$output"
    exit 0
  else
    status=$?
  fi
  printf '%s\n' "$output" >&2
  case "$output" in
    *"error calling GetRemote:"*"timeout"*|*"error calling GetRemote:"*"connection reset by peer"*)
      if [ "$attempt" -lt 3 ]; then
        echo "Hugo asset download interrupted, retrying build ($attempt/2)" >&2
        sleep "$((attempt * 2))"
        continue
      fi
      ;;
  esac
  exit "$status"
done
