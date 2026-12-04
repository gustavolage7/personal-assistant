# Plano de execução — Personal Assistant Beta 1.0

> **Documento vivo.** É a fonte de verdade sobre *onde paramos*. Toda sessão de
> trabalho começa lendo este arquivo e termina atualizando a seção
> **“Ponto atual”** e o **“Histórico de sessões”**.

---

## ▶ Ponto atual

| Campo | Valor |
|---|---|
| Última atualização | 2026-12-04 |
| Etapa concluída mais recente | **Etapa 3 — Login, primeiro acesso, aviso do Beta e configurações básicas** ✅ |
| Etapa em andamento | nenhuma |
| Próxima etapa | **Etapa 4 — Agenda + notificações internas** — aguardando autorização |
| Bloqueios | P5 — usuário publicar no Cloudflare Pages antes da Etapa 4 |
| Branch de trabalho | `main` contém as Etapas 1–3; a Etapa 4 começa em uma branch nova a partir da `main` |

**Próxima ação concreta:** com a autorização da Etapa 4, implementar Agenda +
notificações internas. Lembrete: toda política de dados nova deve exigir
`private.is_onboarded()` (ver `supabase/README.md`).

---

## Como retomar em uma nova sessão

1. Ler **este arquivo** inteiro.
2. Ler `docs/assistente_beta_9_etapas/00-LEIA-ME.md` + o documento da etapa atual.
3. Ler `DECISIONS.md` (decisões já tomadas — não rediscutir sem motivo).
4. Conferir o ambiente:
   ```bash
   git status && git log --oneline -5
   docker compose up -d --build          # app em http://localhost:5180
   docker compose exec web npm run check # lint + typecheck + testes + build
   npm run test:db                       # migrations + RLS (no host)
   ```
5. Continuar da primeira subetapa **não marcada** da etapa em andamento.

## Regras de trabalho (combinadas com o usuário)

- **Uma etapa por vez.** Só iniciar uma etapa com autorização explícita do usuário.
- Ao fim de cada etapa: relatório (arquivos, migrations, decisões, testes, pendências), commit e push.
- **Reserva de limite:** se o limite de uso estiver acabando, PARAR a implementação,
  atualizar “Ponto atual” + marcar subetapas concluídas + registrar o que estava
  em andamento no “Histórico de sessões”, e fazer commit (mesmo parcial, em branch).
- Nunca ler, exibir ou registrar o conteúdo de `secret.txt`, `.env*` ou senhas.
- Mudanças que alterem significativamente o planejamento: consultar o usuário antes.

---

## Status das etapas

| # | Etapa | Status | Branch / commit |
|---|---|---|---|
| 1 | Fundação e arquitetura | ✅ concluída (2026-12-04) | `etapa-1-fundacao` |
| 2 | Usuário inicial superadministrador | ✅ concluída (2026-12-04) | `etapa-2-superadmin` |
| 3 | Login, primeiro acesso, aviso do Beta, configurações básicas | ✅ concluída (2026-12-04) | `etapa-3-primeiro-acesso` |
| 4 | Agenda + notificações internas | ⬜ não iniciada | — |
| 5 | Financeiro | ⬜ não iniciada | — |
| 6 | Compras | ⬜ não iniciada | — |
| 7 | Saúde (sem arquivos) | ⬜ não iniciada | — |
| 8 | Configurações completas, grupos e permissões | ⬜ não iniciada | — |
| 9 | Painel do superadministrador | ⬜ não iniciada | — |

Legenda: ✅ concluída · 🔄 em andamento · ⏳ aguardando · ⬜ não iniciada · ⚠️ bloqueada

---

## Pendências manuais do usuário

| ID | Pendência | Bloqueia | Status |
|---|---|---|---|
| P1 | Aplicar as migrations da Etapa 1 no Supabase remoto | Etapa 2 | ✅ aplicado (2026-12-04) — verificado: anon recebe 42501 nas 12 tabelas |
| P2 | Desligar o cadastro público no Supabase | Etapa 2 (antes de criar contas) | ✅ feito (2026-12-04) — `/auth/v1/settings` confirma `disable_signup=true` |
| P3 | Criar a chave secreta (secret key) em `secret.txt` na raiz | Etapa 2 | ✅ criado (protegido: `.gitignore`, `.dockerignore`, bloqueado no Vite, `chmod 600`) |
| P4 | Mesclar as etapas na `main` | — | ✅ Etapas 1–3 mescladas (2026-12-04, fast-forward) |
| P5 | Publicar no **Cloudflare Pages** (grátis, repo privado — D13). Projeto preparado (`public/_headers`); usuário segue `docs/DEPLOY-CLOUDFLARE.md` | Etapa 4 (usuário quer resolver antes) | 🔄 aguardando o usuário criar a conta e conectar |
| P6 | Decidir se `docs/assistente_beta_9_etapas.zip` entra no repositório | — | ✅ não entra: conteúdo idêntico a `docs/assistente_beta_9_etapas/` (verificado); ignorado no `.gitignore` |
| P7 | Renomear `.env` → `.env.local` | — | ⬜ opcional |
| P8 | Aplicar a migration da Etapa 3 no remoto | Etapa 3 | ✅ aplicado (2026-12-04) |

### Guia P1 — aplicar as migrations (≈10 min, no seu terminal)

Você vai precisar de:
- **Project ref**: o trecho entre `https://` e `.supabase.co` na sua `VITE_SUPABASE_URL`.
- **Senha do banco**: Dashboard › *Project Settings* › *Database* › *Database password*
  (se não souber, use *Reset database password* e guarde no seu gerenciador de senhas).

No terminal, na pasta do projeto:
```bash
npx supabase login                       # abre o navegador para autorizar
npx supabase link --project-ref <ref>    # pede a senha do banco
npx supabase db push --remote --dry-run  # só mostra; deve listar 4 migrations
npx supabase db push --remote           # aplica no projeto da nuvem
```
Depois, no Dashboard › *Table Editor*, as 12 tabelas devem aparecer com **RLS enabled**.
Se algo falhar, cole a mensagem de erro na conversa (nunca a senha).

### Guia P8 — aplicar a migration da Etapa 3 (≈2 min, no seu terminal)
```bash
npx supabase db push --remote --dry-run   # deve listar só 20261204130000_onboarding.sql
npx supabase db push --remote             # confirme com Y
```

### Guia P2 — desligar o cadastro público (≈2 min, no Dashboard)

1. Dashboard do projeto › **Authentication** › **Sign In / Providers**
   (em versões antigas do painel: *Authentication › Providers* / *Settings*).
2. Desative **“Allow new users to sign up”** e salve.
3. **Não** desative o provedor *Email*: ele é necessário para o login com e-mail e senha.

Na Etapa 2 eu testo automaticamente que um cadastro anônimo é recusado.
(Esse teste só será executado **depois** de você confirmar P2, porque se o
cadastro estiver ligado ele criaria uma conta de verdade.)

### Sobre a senha provisória do administrador (não exige nada agora)

Você **não** precisa inventar a senha. O script da Etapa 2 vai **gerar uma
senha forte** e mostrá-la **uma única vez no seu próprio terminal**. Você só:
1. informa o **e-mail** que quer usar como administrador;
2. roda o comando no seu terminal (fora do chat, para a senha não passar pela conversa);
3. guarda a senha no seu gerenciador de senhas;
4. na Etapa 3, ao entrar pela primeira vez, troca por uma senha sua.

---

## Planejamento detalhado

### Etapa 1 — Fundação e arquitetura ✅
Relatório completo na conversa de 2026-12-04 e em `README.md`, `DECISIONS.md`,
`supabase/README.md`. Resumo: React+TS+Vite em Docker (porta 5180, hot reload),
arquitetura com contratos (`src/data/contracts`) e adaptadores Supabase isolados,
12 tabelas com RLS deny-by-default, 30 testes de frontend + 71 asserções de RLS,
CI no GitHub Actions.

### Etapa 2 — Usuário inicial superadministrador
- [x] 2.1 (usuário) P1 — migrations aplicadas no remoto (`npx supabase db push --remote`)
- [x] 2.2 (usuário) P2 — cadastro público desligado (teste automático pendente em 2.4)
- [x] 2.3 Script `scripts/admin/bootstrap-admin.ts` (roda no host/contêiner, nunca no navegador):
      lê URL do `.env` e a chave de `secret.txt`; cria usuário via Admin API com
      `email_confirm: true`; gera senha forte e exibe uma vez; cria `profiles`
      (`must_change_password=true`); insere em `platform_admins`; grava
      `admin_audit_log` sem segredos; **idempotente** (reexecução não duplica nem
      redefine senha sem flag explícita)
- [x] 2.4 Testes: 18 unitários (idempotência, compensação, senha, secret) + `npm run admin:verify`
      no remoto (cadastro anônimo → 422 signup_disabled). Reexecução real: "nada a fazer";
      segundo admin recusado; banco: 1 conta confirmada, perfil com must_change_password=true,
      1 superadmin, 1 registro de auditoria sem segredos
- [x] 2.5 (usuário) superadmin criado (ID `1888260f-…6407`); senha provisória guardada pelo usuário
- [x] 2.6 `scripts/admin/create-user.ts` + seção "Operação do Beta" no README
- [x] 2.7 Relatório + commit + push + atualizar este arquivo
- [x] 2.8 (Etapa 3) confirmar que o superadmin consegue logar e é reconhecido no servidor

### Etapa 3 — Login, primeiro acesso, aviso do Beta, configurações básicas
- [x] 3.1 Migration `20261204130000_onboarding.sql`: aviso v1 `2026.1`, `is_onboarded()`,
      RPC `accept_beta_notice`, trigger de troca real de senha (D15), timezone validado,
      gate nas políticas de `notifications`/`feedback_reports`
- [x] 3.2 Contratos `AuthRepository` (login, reautenticação, troca de senha) e `AccountRepository`
      (perfil, aviso, aceite, is admin) + adaptadores Supabase com tradução de erros
- [x] 3.3 Login real (mostrar/ocultar, validação, msg genérica, freio após 5 falhas, sem cadastro)
- [x] 3.4 `/primeiro-acesso`: aviso com caixa obrigatória → troca da senha provisória
- [x] 3.5 Guard `RequireOnboarded`; conta bloqueada/sem perfil; sessão expirada avisa no login
- [x] 3.6 Configurações (nome, fuso, idioma PT-BR fixo, troca de senha com senha atual, link Sobre o Beta);
      "Sobre o Beta" exibe o texto versionado do banco
- [x] 3.7a Testes: 100 asserções SQL (inclui 29 novas: gate, aceite, trigger, A≠B, bloqueado, nova versão)
      + 70 testes de frontend (deep link não burla gate, fluxo completo, throttle, configurações)
- [x] 3.7b (usuário) P8 — migration aplicada no remoto
- [x] 3.7c Primeiro login real do superadmin (aviso → nova senha → Início). Banco: `must_change_password=false`,
      aceite `2026.1` registrado, auditoria `user.temporary_password_replaced` (metadata sem segredos)
- [x] 3.8 Relatório final + commit + push
- Nota: o dev server no Docker Desktop às vezes serve módulo antigo após muitas edições
  (tela branca "does not provide an export"). Solução: `docker compose restart web`.

### Etapa 4 — Agenda + notificações internas
- [ ] Migrations `agenda_events`, `agenda_requirements`, `agenda_reminder_preferences`, `agenda_event_shares` + RLS + testes negativos
- [ ] Telas lista/calendário, cadastro simples/completo, estados, lembretes
- [ ] Rotina server-side de notificações (verificar Cron no plano Free) com deduplicação; central/sino
- [ ] Relatório

### Etapa 5 — Financeiro
- [ ] Migrations (centavos inteiros), cartões, parcelas (soma exata), contas recorrentes (horizonte finito) + RLS
- [ ] Telas resumo/receitas/despesas/cartões/contas/histórico
- [ ] Relatório

### Etapa 6 — Compras
- [ ] Migrations listas/itens/produtos/estabelecimentos/compras/histórico + vínculo financeiro idempotente
- [ ] Telas + comparação de preço por unidade comparável
- [ ] Relatório

### Etapa 7 — Saúde (sem anexos)
- [ ] Aviso do módulo; consultas, medicamentos simulados, histórico, exames (sem upload)
- [ ] Vínculo opcional com Agenda sem duplicação
- [ ] Relatório

### Etapa 8 — Configurações completas, grupos e permissões
- [ ] RPCs server-side: criar grupo, convidar/aceitar, sair/remover, guardiões, compartilhamento por registro
- [ ] Telas de grupos, privacidade, preferências; testes A/B/C/D
- [ ] Relatório

### Etapa 9 — Painel do superadministrador
- [ ] Edge Functions com JWT + verificação `platform_admins`: criar/bloquear usuário, redefinir senha, feedback
- [ ] Telas do painel; auditoria; testes 403 para não-admin
- [ ] Relatório final do Beta + itens para a versão comercial

---

## Histórico de sessões

| Data | Etapa | O que foi feito | Onde parou |
|---|---|---|---|
| 2026-12-04 | P4/P5/P6 | `main` atualizada (Etapas 1–3); zip ignorado; hospedagem decidida: Cloudflare Pages; `_headers` com CSP validado no build de produção; guia `docs/DEPLOY-CLOUDFLARE.md` | Usuário seguindo o guia do Cloudflare |
| 2026-12-04 | 3 | Migration de primeiro acesso + login, gate, aviso, configurações; migration aplicada; primeiro login real do superadmin verificado no banco | Etapa 3 concluída; aguardando autorização da Etapa 4 |
| 2026-12-04 | 2 | Scripts admin (bootstrap, create-user, verify); superadmin criado pelo usuário; verificação final OK | Etapa 2 concluída; aguardando autorização da Etapa 3 |
| 2026-12-04 | 2 (pré-requisitos) | Supabase CLI logada (conta pessoal) e projeto linkado; migrations aplicadas no remoto e verificadas; cadastro público desligado e verificado | Pronto para iniciar a Etapa 2 |
| 2026-12-04 | 1 | Configuração Git/SSH pessoal; Etapa 1 completa; correção de exposição do `secret.txt` pelo dev server (bloqueado + porta só em localhost); este plano criado; commit e push | Etapa 1 concluída; aguardando P1/P2 e autorização da Etapa 2 |
