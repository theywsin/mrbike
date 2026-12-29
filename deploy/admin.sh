#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
read -rsp 'New admin password (12-128 characters): ' password
echo
read -rsp 'Repeat password: ' confirmation
echo
[[ -n "$password" && "$password" == "$confirmation" ]] || { echo 'Passwords differ or empty'; exit 1; }
printf '%s' "$password" | docker compose run --rm --no-deps -T migrate node scripts/admin-password.mjs "${1:-manager}"
