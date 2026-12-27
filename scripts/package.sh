#!/usr/bin/env bash
# Package the exact committed site, including the movie, Wasm and credits.
set -euo pipefail
cd "$(dirname "$0")/.."
git diff --exit-code HEAD -- site
mkdir -p .build
git archive --format=zip --output=.build/six-dads-web.zip HEAD:site
printf '%s\n' 'The static site is ready in .build/six-dads-web.zip.'
