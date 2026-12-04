# Decisões técnicas

Registro curto de decisões e tradeoffs (doc 01). Formato: contexto → decisão →
consequência. Decisões novas entram no topo de cada etapa.

## Etapa 1 — Fundação e arquitetura (2026-12-04)

### D1. Supabase confinado à camada de adaptadores
- **Contexto:** a versão comercial migrará para Laravel + MySQL sem reescrever o React.
- **Decisão:** a interface depende só de `src/data/contracts` (interfaces) e de
  `src/domain` (tipos/regras). Somente `src/data/supabase/**` importa
  `@supabase/supabase-js`, e somente `src/main.tsx` instancia os adaptadores.
  Uma regra de ESLint (`no-restricted-imports`) **impede** violações.
- **Consequência:** migrar = escrever `createLaravelRepositories()` com os mesmos
  contratos e trocar uma linha em `main.tsx`.

### D2. Autorização real no banco; contrato espelhado no frontend
- **Decisão:** RLS + deny-by-default em todas as tabelas; helpers `SECURITY DEFINER`
  no schema `private` (não exposto pela API). `src/domain/access.ts` replica as
  regras (`canRead/canEdit/canShare/canManage`) **apenas** para decidir o que mostrar.
- **Consequência:** filtros do frontend nunca são a barreira de segurança.

### D3. Etapa 1 cria o schema-base apenas com LEITURA
- **Contexto:** o doc 01 pede o schema-base agora; o pedido da etapa pede para não
  antecipar funcionalidades.
- **Decisão:** criar as tabelas listadas no doc 01 com políticas de **leitura** e
  colunas graváveis mínimas (`profiles.display_name/timezone`). Toda escrita
  sensível (aceite de aviso, grupos, convites, guardiões, notificações, feedback)
  fica para a etapa correspondente, preferencialmente via RPC/Edge Function.
- **Consequência:** nenhuma tela de etapas futuras foi criada; o modelo de
  dados já sustenta as etapas 2–7 com segurança.

### D4. Compartilhamento: enum de visibilidade + concessões tipadas por módulo
- **Decisão:** `record_visibility (private|group|selected)` e
  `share_permission (read|edit)` globais; cada módulo terá sua tabela de
  concessões com FK real (ex.: `agenda_event_shares`), em vez de ACL polimórfica.
- **Consequência:** integridade referencial e RLS simples por módulo; um pouco
  mais de tabelas.

### D5. Memberships com histórico
- **Decisão:** `group_memberships` guarda entradas/saídas (`status`, `left_at`);
  índice único parcial garante uma membership **ativa** por pessoa/grupo.
  Toda permissão de grupo exige membership ativa **e** grupo ativo.

### D6. Testes de RLS em Postgres descartável com stub do Supabase
- **Decisão:** `supabase/tests/bootstrap` emula roles, `auth.users` e `auth.uid()`,
  inclusive os privilégios padrão permissivos do Supabase, para provar que as
  migrations revogam o necessário. Não sobe a stack Supabase local (pesada).
- **Consequência:** testes rápidos (local e CI). Diferenças finas do Supabase
  real (ex.: extensões, roles internas) só aparecem ao aplicar no remoto:
  rodar `supabase db push --remote --dry-run` antes.

### D7. Docker de desenvolvimento
- **Decisão:** Node 24 LTS (`bookworm-slim`, glibc), código via bind mount,
  `node_modules` em volume nomeado; `docker/dev-entrypoint.sh` reinstala
  automaticamente (`npm ci`) quando o `package-lock.json` muda.
- **Porta padrão 5180** (5173 e 5174 já estavam ocupadas na máquina de
  desenvolvimento); configurável por `WEB_PORT`.
- **Usuário do processo:** `root` por padrão porque, no Docker Desktop, o bind
  mount aparece como root no contêiner e os arquivos criados pertencem ao usuário
  do host (verificado). No Docker Engine nativo usar `DEV_CONTAINER_USER=node`.
- Hot reload validado **sem polling**; `DEV_WATCH_POLLING=true` como alternativa.
- **Porta publicada só em `127.0.0.1`** e `server.fs.deny` no Vite bloqueando
  `.env*`, `secret.txt`, `*secret*`, chaves e `backups/`. Motivo: o dev server
  serve arquivos da raiz do projeto; um `secret.txt` chegou a ficar acessível pela
  rede local antes desta correção (verificado e corrigido em 2026-12-04).

### D14. Chave secreta do Supabase para operação
- `secret.txt` (raiz, ignorado pelo Git/Docker, `chmod 600`) é usado **somente**
  por scripts de operação executados pelo operador (Etapa 2+). Nunca por código
  do frontend nem por variáveis `VITE_*`.

### D8. Versões de dependências
- TypeScript **6.0** (não 7.x): `typescript-eslint` suporta até `<6.1`.
- ESLint **9** (não 10): `eslint-plugin-jsx-a11y` (acessibilidade) ainda não suporta 10.
- Demais dependências nas versões estáveis mais recentes (React 19.3, React
  Router 8, Vite 8, Vitest 5, TanStack Query 5, Zod 4, supabase-js 2).

### D9. UI: componentes próprios + Radix primitives
- **Decisão (aprovada):** `src/components/ui` próprios com CSS Modules e design
  tokens; Radix apenas onde acessibilidade é difícil (Dialog para o menu móvel,
  Toast). Sem biblioteca visual completa.

### D10. Estado de servidor com TanStack Query
- `staleTime` 30s, retry só para falhas transitórias (rede/timeout/5xx),
  mutations **sem** retry automático (evita gravação duplicada). Erros passam por
  `src/lib/errors.ts` (mensagens PT-BR sem detalhes técnicos).

### D11. Pré-visualização do layout sem login (somente dev)
- **Contexto:** o login real chega na Etapa 3 e ainda não há usuários (Etapa 2).
- **Decisão:** `VITE_DEV_SHELL_PREVIEW=true` libera a navegação do layout em
  `npm run dev`. Depende de `import.meta.env.DEV`, que é `false` no build:
  o atalho é removido do bundle de produção (verificado). Não concede dados —
  sem sessão, o RLS nega tudo.

### D12. Cliente Supabase
- Somente chave **publishable**; `detectSessionInUrl: false` (Beta sem magic link,
  OAuth ou recuperação por e-mail), fluxo PKCE. A validação do ambiente e o build
  **recusam** chaves `sb_secret_` ou JWT `service_role` em variáveis `VITE_*`.

### D13. Hospedagem: Cloudflare Pages (decidido em 2026-12-04)
- Requisito: custo zero e repositório **privado**. Cloudflare Pages grátis:
  tráfego ilimitado, 500 builds/mês, aceita repo privado. Descartados: GitHub
  Pages (exige repo público no plano grátis), Vercel Hobby (termos restritos a
  uso não comercial), Netlify (limites menores; alternativa válida).
- Fallback de SPA nativo do Pages; `public/_redirects` removido (o Pages
  rejeita a regra `/* /index.html 200` como loop).
- `public/_headers` com CSP restrita (`script-src 'self'`, `connect-src` só
  Supabase), `frame-ancestors 'none'`, HSTS, `noindex`. Validada localmente
  com o build de produção (login falho chega ao Supabase, sem violações).

## Etapa 3 — Login e primeiro acesso (2026-12-04)

### D15. Liberação da senha provisória por trigger no banco
- `must_change_password` vira `false` **somente** por um trigger em
  `auth.users` que reage à mudança real de `encrypted_password` (feita pelo
  Supabase Auth). O navegador não tem como "declarar" que trocou a senha.
  Alternativa descartada: RPC chamada pelo cliente após `updateUser` (forjável).
- Aceite do aviso: RPC `accept_beta_notice` (SECURITY DEFINER) que aceita só a
  versão vigente e grava histórico + atalho no perfil, juntos.
- Gate no servidor: `private.is_onboarded()`; políticas de dados dos módulos
  devem exigi-lo (ver `supabase/README.md`).

### D16. Login e senha
- Mensagem de falha de login **genérica** para todos os motivos (inexistente,
  não confirmado, banido). Freio no cliente após 5 falhas (30 s) além do limite
  do Supabase Auth.
- Política: 12–72 caracteres (72 = limite do bcrypt), com letra e número.
- Troca voluntária em Configurações reautentica com a senha atual
  (`signInWithPassword`) antes de `updateUser`.
- Ao trocar de usuário/sair, o cache do TanStack Query é limpo.

## Etapa 4 — Agenda (2026-12-04)

### D17. Modelo da Agenda
- Banco grava só o ciclo de vida (`planned`/`done`/`cancelled`). "Preparação
  pendente" e "pronto" são calculados dos requisitos obrigatórios
  (`src/domain/agenda.ts`); "concluído" só por ação explícita; data passada
  não conclui.
- Horários em UTC (`starts_at`) + fuso IANA do evento; conversão sem
  biblioteca (`src/lib/datetime.ts`, testada com horário de verão).
- Evento + requisitos salvos numa transação pela RPC `save_agenda_event`
  (SECURITY INVOKER, a RLS continua valendo); requisitos com id são
  atualizados preservando "atendido".
- Compartilhamento: ACL completa no banco já na 4A; a tela de
  compartilhamento fica para a Etapa 8 (sem grupos não há com quem
  compartilhar). A lista mostra eventos compartilhados recebidos.
- Filtro por estado é aplicado no cliente sobre as páginas carregadas (o
  estado depende dos requisitos); período e busca são no servidor.

### D18. Lembretes e notificações (Etapa 4B)
- Motor em SQL (`private.process_agenda_reminders`) agendado no Supabase Cron
  (pg_cron, plano gratuito) a cada 5 min — sem Edge Function, sem navegador.
  Precisão de até 5 min.
- Deduplicação pela própria `notifications` (`unique(recipient, dedupe_key)`,
  chave inclui o horário do evento): é o "ledger" de processamento.
- Notificações já geradas permanecem como histórico; abrir a origem revalida o
  acesso (registro excluído/sem permissão → mensagem neutra).
- Antecedências oferecidas: 7d, 4d, 1d, 1h, no horário (o banco aceita 0–30 dias).
- Sino atualiza a cada 60 s e ao voltar para a aba (sem Realtime, para poupar
  o plano gratuito).

### Inconsistências encontradas nos documentos
- O pedido menciona `.env.local`; o projeto tinha `.env`. O Vite lê ambos
  (`.env.local` tem prioridade). O Docker Compose lê apenas `.env` para suas
  próprias variáveis (`WEB_PORT` etc.).
- O doc 01 lista `profiles.beta_notice_version_accepted` **e** a tabela
  `beta_notice_acceptances`. Ambos foram criados: a tabela é o histórico; a
  coluna é o atalho da versão vigente. A Etapa 3 deve atualizá-los juntos, no servidor.
- O doc 00 pede "biblioteca de componentes"; o pedido da etapa pede evitar
  dependências desnecessárias → resolvido em D9.
