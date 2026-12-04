#!/bin/sh
# Aplica o stub do Supabase + todas as migrations em um Postgres LIMPO e
# executa os testes de RLS. Usa as variáveis padrão do psql (PGHOST, PGUSER,
# PGPASSWORD, PGDATABASE). Uso: ver scripts/test-db.sh e .github/workflows/ci.yml
set -eu

cd "$(dirname "$0")/.."   # -> supabase/

PSQL="psql -X -q -v ON_ERROR_STOP=1 --no-psqlrc"

echo "==> Stub do ambiente Supabase (somente testes)"
$PSQL -f tests/bootstrap/00_supabase_stub.sql

echo "==> Migrations"
for migration in $(ls migrations/*.sql | sort); do
  echo "    aplicando $migration"
  $PSQL -f "$migration"
done

echo "==> Testes de RLS"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
for test in $(ls tests/rls/*.sql | sort); do
  echo "    $test"
  # Sem pipe direto: o código de saída do psql precisa ser preservado.
  status=0
  $PSQL -o /dev/null -f "$test" >"$log" 2>&1 || status=$?
  sed -E "s/^psql:[^ ]+ (NOTICE|ERROR):  /      /" "$log"
  if [ "$status" -ne 0 ]; then
    echo "==> FALHA em $test" >&2
    exit "$status"
  fi
done

echo "==> OK: migrations aplicadas em base limpa e testes de RLS aprovados."
