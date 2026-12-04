#!/usr/bin/env bash
# Usage: tools/check_anonymous.sh [range]   (default: all history)
set -euo pipefail
range="${1:-HEAD}"
ok_name="Rosetta contributors"
ok_mail="rosetta-lang-contributors@users.noreply.github.com"
fail=0
while IFS=$'\x1f' read -r sha an ae cn ce; do
  if [[ "$an" != "$ok_name" || "$ae" != "$ok_mail" ]]; then
    echo "author not anonymous: $sha"; fail=1; fi
  if ! [[ ( "$cn" == "$ok_name" && "$ce" == "$ok_mail" ) || ( "$cn" == "GitHub" && "$ce" == "noreply@github.com" ) ]]; then
    echo "committer not anonymous: $sha"; fail=1; fi
done < <(git log --format='%H%x1f%an%x1f%ae%x1f%cn%x1f%ce' "$range")
if git log --format='%B' "$range" | grep -qiE '^(co-authored-by|signed-off-by):'; then
  echo "commit message carries a Co-authored-by or Signed-off-by trailer"; fail=1; fi
[[ $fail -eq 0 ]] && echo "anonymous history: ok"
exit $fail
