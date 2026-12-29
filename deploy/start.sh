#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
grep -qx 'COMPOSE_FILE=compose.yaml:compose.production.yaml' .env || { echo 'Check .env first'; exit 1; }
docker compose config -q
docker compose build --pull migrate app
docker compose up -d --wait --wait-timeout 180
curl -fsS http://127.0.0.1:3032/api/health
echo
