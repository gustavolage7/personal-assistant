# syntax=docker/dockerfile:1

# Ambiente de desenvolvimento do frontend (React + Vite).
# O código-fonte é montado via bind mount pelo compose.yaml; as dependências
# ficam em um volume nomeado próprio do contêiner (/app/node_modules), para não
# conflitarem com um eventual node_modules da máquina hospedeira.

FROM node:24-bookworm-slim AS dev

ENV NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false \
    NPM_CONFIG_AUDIT=false

WORKDIR /app
RUN chown node:node /app
USER node

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci && sha256sum package-lock.json | cut -d' ' -f1 > node_modules/.package-lock.sha256

COPY --chown=node:node docker/dev-entrypoint.sh /usr/local/bin/dev-entrypoint.sh

EXPOSE 5173
ENTRYPOINT ["sh", "/usr/local/bin/dev-entrypoint.sh"]
CMD ["npm", "run", "dev"]
