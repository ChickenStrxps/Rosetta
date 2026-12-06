#!/usr/bin/env bash
# Puts the bench worktree back to the seeded starting point.
#   bash bench/think/reset.sh <BrickedAndLayered worktree>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
m="$1/tools/prototypes/car/mockups"
cp "$here/w900.base.rsa" "$m/w900.rsa"
node "$here/../../bin/rosetta.mjs" build "$m/w900.rsa" --js "$m/w900.js" --mockup
