# Banco de dados (Supabase / PostgreSQL)

O banco roda no **Supabase na nuvem**. Este diretório contém tudo o que é
versionado sobre ele:

```text
supabase/
  migrations/          SQL versionado, aplicado em ordem (fonte da verdade do schema)
  functions/           Edge Functions (operações privilegiadas — a partir da Etapa 2/3)
  tests/
    bootstrap/         stub mínimo do Supabase, SOMENTE para testes locais/CI
    rls/               testes de políticas RLS (usuários fictícios A/B/C/D)
    run.sh             aplica stub + migrations em base limpa e roda os testes
```

> **Estado atual:** as migrations da Etapa 1 estão **versionadas e testadas
> localmente**, mas **ainda não foram aplicadas no projeto remoto**
> `personal-assistant-beta`. Aplique-as somente após revisar (ver abaixo).

## Migrations da Etapa 1

| Arquivo | Conteúdo |
|---|---|
| `20261204120000_foundation.sql` | schema `private`, deny-by-default, enums `record_visibility` / `share_permission`, trigger `updated_at` |
| `20261204120100_identity.sql` | `beta_notice_versions`, `beta_notice_acceptances`, `profiles`, `platform_admins`, `private.is_platform_admin()` |
| `20261204120200_groups.sql` | `groups`, `group_memberships`, `group_invitations`, `managed_profiles`, `managed_profile_guardians` + helpers de autorização |
| `20261204120300_notifications_feedback_audit.sql` | `notifications`, `feedback_reports`, `admin_audit_log` (append-only) |

## Migration da Etapa 3

| Arquivo | Conteúdo |
|---|---|
| `20261204130000_onboarding.sql` | aviso v1 (`2026.1`); `private.current_beta_notice_version()`, `private.is_onboarded()`; RPC `public.accept_beta_notice(version)`; trigger em `auth.users` que libera `must_change_password` quando a senha muda de fato (+ auditoria); validação do timezone; `notifications`/`feedback_reports` passam a exigir `is_onboarded()` |

**Gate de primeiro acesso no servidor:** `private.is_onboarded()` = perfil
ativo + senha provisória trocada + aviso vigente aceito. **Toda política de
dados dos módulos (Etapas 4–7) deve exigir `private.is_onboarded()`**, para
que uma chamada direta à API não burle o gate da interface.

**Atenção (Etapa 9):** ao redefinir a senha de alguém pelo painel, gravar
`must_change_password = true` **depois** de atualizar a senha (o trigger a
libera quando a senha muda).

Não há `seed.sql` nesta etapa: os dados fictícios de teste ficam dentro dos
testes (`tests/rls/`) e são desfeitos com `ROLLBACK`. Seeds futuros, se
necessários, devem conter **somente** entidades fictícias.

## Migration da Etapa 4A

| Arquivo | Conteúdo |
|---|---|
| `20261204140000_agenda.sql` | `agenda_events`, `agenda_requirements`, `agenda_event_shares`; helpers `has_agenda_share`, `can_read_agenda_event`, `can_edit_agenda_event`, `is_agenda_event_owner`, `shares_active_group`; trigger de autoria; RPC `save_agenda_event` (SECURITY INVOKER) |

Regras da Agenda: privado por padrão; `group` = membros ativos leem; `selected`
= concessão explícita (`read`/`edit`) só para quem compartilha grupo ativo com
o dono; somente o dono exclui e altera compartilhamento; requisitos herdam a
permissão do evento; tudo exige `is_onboarded()`.

## Migration da Etapa 4B

| Arquivo | Conteúdo |
|---|---|
| `20261204150000_agenda_reminders.sql` | `agenda_reminder_preferences` (pessoais), `notifications` passa a aceitar `update(read_at)` do destinatário, motor `private.process_agenda_reminders()` e job `agenda-reminders` no **Supabase Cron** (a cada 5 min; criado só se `pg_cron` existir) |

Motor: 1 notificação por (destinatário, evento, antecedência, horário do
evento) via `dedupe_key` única; reexecutar não duplica; remarcar gera os
lembretes do novo horário; cancelado/concluído/excluído ou sem acesso atual
(ex-membro, conta bloqueada) não gera; janela de 1 dia evita lembretes
atrasados. Conferir o job: Dashboard → Integrations → Cron → `agenda-reminders`.

**Lição (RLS):** políticas de INSERT/UPDATE com `RETURNING` não podem buscar a
própria linha pelo `id` numa função — ela ainda não é visível. Avaliar as
colunas da linha diretamente (ver `agenda_events_select`).

## Testar localmente (sem tocar no Supabase remoto)

```bash
npm run test:db          # ou: bash scripts/test-db.sh
```

Sobe um Postgres 17 descartável (Docker, dados em memória), aplica o stub +
todas as migrations em base **limpa** e executa os testes de RLS. O mesmo
roda no GitHub Actions (job `database`).

## Aplicar no Supabase remoto (manual, após revisão)

Pré-requisitos: senha do banco do projeto (Dashboard › Project Settings ›
Database) e o *project ref* (parte da URL `https://<ref>.supabase.co`).
**Nunca** grave a senha em arquivos do repositório.

```bash
npx supabase login                         # abre o navegador para autenticar a CLI
npx supabase link --project-ref <ref>      # pede a senha do banco
npx supabase db push --remote --dry-run    # mostra o que será aplicado (--remote = nuvem)
npx supabase db push --remote              # aplica as migrations pendentes
```

A CLI registra as migrations aplicadas em `supabase_migrations.schema_migrations`.
Evite colar SQL manualmente no SQL Editor: o histórico deixaria de ser rastreado.

Após aplicar, confira no Dashboard › Database › Tables que todas as tabelas
mostram **RLS enabled**.

## Política de atualização e reversão

- **Somente para frente:** migration aplicada não é editada. Correções viram
  uma nova migration com timestamp posterior.
- Toda migration nova: RLS habilitado, `revoke` de `anon`/`authenticated`,
  `grant` mínimo explícito, políticas pequenas e **teste negativo** em
  `tests/rls/`.
- Funções `SECURITY DEFINER`: `set search_path = ''`, nomes qualificados,
  baseadas em `auth.uid()`, `EXECUTE` revogado de `public` e concedido só a
  quem precisa. O teste verifica `search_path` de todas elas.
- **Reversão da Etapa 1** (somente em projeto de testes, nunca com dados reais):

  ```sql
  drop table if exists public.admin_audit_log, public.feedback_reports, public.notifications,
    public.managed_profile_guardians, public.managed_profiles, public.group_invitations,
    public.group_memberships, public.groups, public.platform_admins, public.profiles,
    public.beta_notice_acceptances, public.beta_notice_versions cascade;
  drop type if exists public.share_permission, public.record_visibility;
  drop schema if exists private cascade;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
  delete from supabase_migrations.schema_migrations where version like '20261204%';
  ```

## Matriz de permissões (Etapa 1)

Acesso via Data API (chave publishable + JWT do usuário). `service_role`
(somente servidor/Edge Functions) ignora RLS e não aparece aqui.

| Tabela | anon | authenticated: leitura | authenticated: escrita |
|---|---|---|---|
| `profiles` | ✗ | só o próprio | `update` só de `display_name`, `timezone` no próprio |
| `platform_admins` | ✗ | só a própria linha | ✗ |
| `beta_notice_versions` | ✗ | versões publicadas | ✗ |
| `beta_notice_acceptances` | ✗ | só os próprios | só via RPC `accept_beta_notice` (versão vigente) |
| `groups` | ✗ | membros **ativos** | ✗ (Etapa 8) |
| `group_memberships` | ✗ | as próprias + as dos grupos em que é membro ativo | ✗ |
| `group_invitations` | ✗ | convidado + owner/admin do grupo | ✗ |
| `managed_profiles` | ✗ | responsável ativo + owner/admin do grupo | ✗ |
| `managed_profile_guardians` | ✗ | o próprio vínculo + owner/admin do grupo | ✗ |
| `notifications` | ✗ | só o destinatário, após o primeiro acesso | só `read_at` (marcar lida); criação só pelo motor |
| `feedback_reports` | ✗ | só o autor, após o primeiro acesso | ✗ (tela de Feedback) |
| `agenda_events` | ✗ | dono; membros ativos se `group`; concessão se `selected` | dono cria/exclui; dono ou concessão `edit` altera (só o dono muda compartilhamento) |
| `agenda_requirements` | ✗ | quem lê o evento | quem edita o evento |
| `agenda_event_shares` | ✗ | dono do evento e o próprio beneficiário | só o dono, para quem compartilha grupo ativo |
| `agenda_reminder_preferences` | ✗ | só as próprias, em eventos que lê | só as próprias, em eventos que lê |
| `admin_audit_log` | ✗ | ✗ | ✗ (append-only, até para service_role) |

Regras transversais garantidas pelos testes:

- superadmin da plataforma **não** lê dados de terceiros por ser superadmin;
- admin de grupo **não** lê dados privados dos membros;
- sair/ser removido do grupo encerra o acesso **imediatamente**;
- não é possível remover o último superadmin.

### Helpers de autorização (`private`)

| Função | Retorna `true` quando o usuário atual (`auth.uid()`)… |
|---|---|
| `is_platform_admin()` | está em `platform_admins` |
| `is_onboarded()` | tem perfil ativo, trocou a senha provisória e aceitou o aviso vigente |
| `is_active_group_member(group)` | tem membership ativa em grupo ativo |
| `is_group_admin(group)` | é owner/admin ativo do grupo |
| `is_active_guardian(profile, min)` | é responsável ativo (`read` < `edit` < `manage`) e membro ativo do grupo do perfil |
| `can_read_shared_record(owner, visibility, group)` | é o proprietário, ou `visibility = 'group'` e é membro ativo |

Padrão para os módulos (Etapas 4–7): colunas `owner_user_id`,
`subject_managed_profile_id`, `created_by_user_id`, `group_id`, `visibility`
e uma tabela de concessões **tipada por módulo** (ex.: `agenda_event_shares`),
compondo `can_read_shared_record(...) OR EXISTS (concessão)`. O mesmo contrato
existe no frontend em `src/domain/access.ts` (apenas para a interface).

## Backup e restauração

Backups **fora do repositório** (a pasta `backups/` e arquivos `*.dump` são
ignorados pelo Git, mas prefira um diretório fora do projeto, protegido).

```bash
DEST=~/backups/personal-assistant/$(date +%F)
mkdir -p "$DEST" && chmod 700 "$DEST"
npx supabase db dump --linked --role-only -f "$DEST/roles.sql"
npx supabase db dump --linked             -f "$DEST/schema.sql"
npx supabase db dump --linked --data-only --use-copy -f "$DEST/data.sql"
```

> Confira com `npx supabase db dump --help` quais schemas cada modo inclui na
> versão instalada da CLI (por exemplo, se dados de `auth` entram no dump).

**Testar a restauração** (com dados fictícios) em um projeto Supabase de
testes separado — nunca no projeto do Beta:

```bash
psql "<connection-string-do-projeto-de-teste>" -f "$DEST/roles.sql"
psql "<connection-string-do-projeto-de-teste>" -f "$DEST/schema.sql"
psql "<connection-string-do-projeto-de-teste>" -f "$DEST/data.sql"
```

### Registro de backups

| Data | Tipo | Restauração testada? | Responsável |
|---|---|---|---|
| — | nenhum backup realizado ainda | — | — |

## Plano gratuito do Supabase

Projetos do plano Free podem ser **pausados por inatividade** e têm limites
de armazenamento, banda e funções. Esses limites mudam: verifique as
condições vigentes no Dashboard (Billing / Usage) antes de iniciar os testes
e periodicamente durante o Beta. Se o projeto for pausado, reative-o pelo
Dashboard; os dados são preservados conforme a política vigente.
