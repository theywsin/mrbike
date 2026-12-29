#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
domain=${1:-}
if [[ ! $domain =~ ^([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$ ]]; then
  echo 'Enter just the domain, e.g. bash deploy/setup.sh shop.example.com' >&2
  exit 1
fi
if [[ -e .env || -L .env ]]; then
  echo 'Existing .env preserved. See deploy/README.md for updates.' >&2
  exit 1
fi
umask 077
set -C
db=$(openssl rand -hex 32)
auth=$(openssl rand -hex 32)
sms=$(openssl rand -hex 32)
payment=$(openssl rand -hex 32)
cat > .env <<ENV
COMPOSE_PROJECT_NAME=mrbike
COMPOSE_FILE=compose.yaml:compose.production.yaml
POSTGRES_DB=mrbike
POSTGRES_USER=mrbike
POSTGRES_PASSWORD=$db
POSTGRES_IMAGE=postgres:17-bookworm
NODE_IMAGE=node:22-bookworm-slim
APP_PORT=3032
BETTER_AUTH_URL=https://$domain
BETTER_AUTH_SECRET=$auth
AUTH_TRUST_PROXY=1
PAYMENT_CONFIG_KEY=$payment
PAYMENT_PROVIDER=disabled
CATALOG_DEMO=0
SMS_CONFIG_KEY=$sms
SMS_DELIVERY_ENABLED=0
MELIPAYAMAK_API_TOKEN=
MELIPAYAMAK_PATTERN_ID=
LIMOSMS_API_KEY=
LIMOSMS_SENDER=
ENV
echo 'Created .env. Keep a private backup.'
