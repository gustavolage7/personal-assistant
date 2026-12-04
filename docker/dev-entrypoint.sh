#!/bin/sh
# Mantém o volume /app/node_modules sincronizado com o package-lock.json.
# O volume é persistente entre recriações do contêiner; se o lockfile mudou
# (nova dependência, atualização), reinstala com `npm ci` antes de iniciar.
set -eu

marker="node_modules/.package-lock.sha256"
current="$(sha256sum package-lock.json | cut -d' ' -f1)"

if [ ! -f "$marker" ] || [ "$(cat "$marker")" != "$current" ]; then
  echo "[dev-entrypoint] package-lock.json alterado: executando npm ci..."
  npm ci
  echo "$current" > "$marker"
fi

exec "$@"
