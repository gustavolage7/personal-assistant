#!/usr/bin/env bash
# Testa migrations + RLS em um Postgres DESCARTÁVEL (Docker, dados em memória).
# Não acessa o Supabase remoto. Executar na máquina hospedeira:
#   npm run test:db      (ou)      bash scripts/test-db.sh
set -euo pipefail

cd "$(dirname "$0")/.."

cleanup() {
  docker compose --profile test rm --stop --force --volumes supabase-test-db >/dev/null 2>&1 || true
}
trap cleanup EXIT

cleanup
docker compose --profile test up --detach --wait supabase-test-db
docker compose --profile test exec -T \
  -e PGUSER=postgres -e PGDATABASE=postgres \
  supabase-test-db sh /supabase/tests/run.sh
