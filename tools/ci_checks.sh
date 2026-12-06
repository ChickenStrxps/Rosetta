#!/usr/bin/env bash
# The one check script. CI runs it; run it locally before every push.
set -euo pipefail
cd "$(dirname "$0")/.."
echo "== node tests"
node --test "tests/**/*.test.mjs"
echo "== agreement table"
node tools/agree.mjs
echo "== toolchains (missing ones are skipped; CI installs them once backends land in M3)"
for t in node luau java elixir nasm; do
  if command -v "$t" >/dev/null 2>&1; then echo "  $t: found"; else echo "  $t: missing"; fi
done
