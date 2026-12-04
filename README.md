# personal-assistant

A personal assistant for managing schedules, finances, shopping lists, and health records.

**Assistente Pessoal — Beta 1.0 (fechado).** Quatro módulos independentes —
Agenda, Financeiro, Compras e Saúde — para teste privado com dados fictícios.

- Planejamento e regras de negócio: [`docs/assistente_beta_9_etapas/`](docs/assistente_beta_9_etapas/00-LEIA-ME.md)
- Decisões técnicas: [`DECISIONS.md`](DECISIONS.md)
- Banco, migrations, permissões e backup: [`supabase/README.md`](supabase/README.md)

**Estado:** Etapa 1 (Fundação e arquitetura) concluída. Login real a partir da Etapa 3.

## Stack

React 19 + TypeScript + Vite · React Router · TanStack Query · Zod · Radix
primitives · Supabase (Auth + PostgreSQL com RLS) na nuvem · Docker Compose
para desenvolvimento · Vitest + Testing Library · ESLint (com regras de
acessibilidade) · GitHub Actions.

## Pré-requisitos

- Docker com Docker Compose v2 (testado com Docker Desktop 28 / Compose 2.26).
- Acesso ao projeto Supabase `personal-assistant-beta` (URL e chave **publishable**).
- Node.js **não** é necessário na máquina para rodar o app (roda no contêiner).
  É usado apenas para `npx supabase …` e, opcionalmente, para o editor.

## Primeira execução

```bash
# 1. Variáveis de ambiente (NUNCA versionadas)
cp .env.example .env.local
#    edite .env.local: VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY
#    (Dashboard › Project Settings › API Keys — use a chave publishable)

# 2. Subir o frontend
docker compose up -d --build

# 3. Abrir no navegador
#    http://localhost:5180
```

O Vite lê `.env` e `.env.local` da raiz (montada no contêiner em `/app`);
`.env.local` tem prioridade. Somente variáveis `VITE_*` chegam ao navegador —
por isso nelas só entram valores **públicos**. O build é interrompido se uma
variável `VITE_*` contiver uma chave secreta (`sb_secret_…`) ou `service_role`.

## Comandos do ambiente

| Ação | Comando |
|---|---|
| Iniciar (e reconstruir se necessário) | `docker compose up -d --build` |
| Ver logs | `docker compose logs -f web` |
| Status | `docker compose ps` |
| Interromper | `docker compose stop` |
| Interromper e remover contêineres | `docker compose down` |
| Reconstruir do zero (inclui `node_modules`) | `docker compose down -v && docker compose up -d --build` |
| Shell no contêiner | `docker compose exec web sh` |

### Scripts do projeto (executar dentro do contêiner)

```bash
docker compose exec web npm run lint        # ESLint (inclui acessibilidade e regras de arquitetura)
docker compose exec web npm run typecheck   # TypeScript
docker compose exec web npm test            # testes unitários e de integração (Vitest)
docker compose exec web npm run build       # build de produção em dist/
docker compose exec web npm run check       # todos os anteriores em sequência
```

Testes de banco (migrations + RLS) — rodam **na máquina hospedeira**, pois
sobem um Postgres descartável via Docker:

```bash
npm run test:db        # ou: bash scripts/test-db.sh
```

### Dependências

Ficam no volume `node_modules` do contêiner (não no host). Para adicionar uma:

```bash
docker compose exec web npm install <pacote>
```

O `package-lock.json` é atualizado no projeto e, se ele mudar por outra via
(ex.: `git pull`), o contêiner executa `npm ci` automaticamente ao reiniciar
(`docker compose up -d --build`).

### Hot reload

Funciona por eventos do sistema de arquivos (validado no Docker Desktop).
Se as alterações não forem detectadas no seu ambiente, adicione ao arquivo
`.env` (o Compose não lê `.env.local`):

```bash
DEV_WATCH_POLLING=true
```

### Porta

Padrão **5180** (5173/5174 costumam estar em uso por outros projetos).
Para trocar, defina `WEB_PORT=<porta>` no `.env`.

### Docker Engine nativo (Linux sem Docker Desktop)

No Docker Desktop o processo roda como `root` no contêiner e os arquivos
criados pertencem ao seu usuário no host. No Docker Engine nativo isso criaria
arquivos de root no projeto; nesse caso, se seu UID for 1000, defina no `.env`:

```bash
DEV_CONTAINER_USER=node
```

e recrie o volume: `docker compose down -v && docker compose up -d --build`.

### Pré-visualizar o layout sem login (somente desenvolvimento)

Até a Etapa 3 não há tela de login funcional. Para navegar pelo layout:

```bash
# em .env.local
VITE_DEV_SHELL_PREVIEW=true
```

Reinicie (`docker compose restart web`). Isso só existe em modo dev — o
atalho é removido do build de produção — e não dá acesso a dados (o banco
nega tudo sem sessão).

## Operação do Beta (contas)

Sem cadastro público: contas são criadas pelo operador com scripts que usam a
**secret key** do Supabase, lida de `secret.txt` (raiz do projeto, ignorado pelo
Git, bloqueado no dev server). A secret key **nunca** vai para o frontend.

Execute **no seu terminal** (não cole a saída em chats: ela contém a senha provisória):

```bash
# Verificar segurança do Auth (usa só a chave pública; pode rodar a qualquer momento)
docker compose exec web npm run admin:verify

# Criar o superadministrador inicial (uma única vez)
docker compose exec web npm run admin:bootstrap -- --email voce@exemplo.com --name "Seu Nome"

# Criar a conta de um testador
docker compose exec web npm run admin:create-user -- --email pessoa@exemplo.com --name "Nome"
```

- A senha provisória (24 caracteres, gerada com criptografia) aparece **uma
  única vez** e não é salva em lugar nenhum. Entregue-a por canal privado.
- A conta é criada já confirmada (sem e-mail) e com troca de senha obrigatória
  no primeiro acesso (Etapa 3).
- **Idempotente:** reexecutar o bootstrap não cria outra conta, não duplica o
  superadmin e **não redefine senhas**. Conta já existente só vira superadmin
  com `--promote-existing`; um segundo superadmin exige `--allow-additional-admin`.
- Se a gravação no banco falhar após criar a conta, ela é removida
  automaticamente (compensação), para a nova tentativa começar do zero.
- Limite de segurança: 20 contas no Beta (`create-user`).
- Redefinição de senha esquecida: painel do superadmin (Etapa 9). Até lá, use
  Dashboard › Authentication › Users.
- Recomendado: ativar MFA na sua conta do supabase.com (quem acessa o painel
  tem poder total sobre o projeto).

## Estrutura

```text
src/
  app/              providers, rotas, guards, navegação, query client
  layouts/          AppLayout (topbar + sidebar/gaveta), AuthLayout
  features/         auth, dashboard, beta, system (404, erros, placeholders)
  components/ui/    componentes reutilizáveis (Button, Card, TextField, Toast, Drawer…)
  domain/           tipos e regras independentes de backend (auth, profile, access)
  data/contracts/   interfaces dos repositórios (o que a UI conhece)
  data/supabase/    implementação Beta dos contratos (único lugar com supabase-js)
  lib/              env (validação), erros (tratamento central)
  hooks/            hooks genéricos (título da página, status online)
  styles/           design tokens e estilos globais
supabase/           migrations, testes de RLS, Edge Functions
tests/              unit/, integration/ (e2e/ em etapas futuras)
docker/             entrypoint do contêiner de desenvolvimento
```

Regras de arquitetura (verificadas pelo ESLint):

- componentes, hooks e features **não** importam `@supabase/supabase-js` nem
  `src/data/supabase` — usam `useRepositories()` e os contratos;
- novas features ficam em `src/features/<nome>/` com `pages/`, `components/`, `hooks/`.

## Publicação (hosting estático)

```bash
docker compose exec web npm run build    # gera dist/
```

Hospedagem: **Cloudflare Pages** (plano gratuito, repositório privado). Passo a
passo completo em [`docs/DEPLOY-CLOUDFLARE.md`](docs/DEPLOY-CLOUDFLARE.md).

- Cada push na `main` publica automaticamente.
- Fallback de SPA: nativo do Cloudflare Pages (sem `404.html`, qualquer rota
  abre o `index.html`).
- `public/_headers`: CSP e demais cabeçalhos de segurança.
- No painel do Cloudflare só existem as variáveis **públicas**
  `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

## CI

`.github/workflows/ci.yml` roda lint, typecheck, testes e build (com valores
fictícios, sem segredos) e as migrations + testes de RLS em um Postgres
descartável.

## Segurança — resumo

- Sem cadastro público, sem e-mails, sem recuperação por e-mail (Beta fechado).
- RLS e deny-by-default em todas as tabelas; o frontend nunca é a barreira de segurança.
- No navegador, somente a chave publishable. Operações privilegiadas: Edge
  Functions/scripts no servidor (Etapas 2, 3 e 9).
- `.env*` (exceto `.env.example`) e backups são ignorados pelo Git.
