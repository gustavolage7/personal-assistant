-- =============================================================================
-- Etapa 1 · Notificações internas, feedback e auditoria administrativa.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Notificações SOMENTE in-app (sem e-mail/push). Geradas por rotina
-- server-side (Etapa 4) com deduplicação por destinatário.
-- -----------------------------------------------------------------------------
create table public.notifications (
  id                  uuid primary key default gen_random_uuid(),
  recipient_user_id   uuid not null references auth.users (id) on delete cascade,
  category            text not null
                        check (category in ('agenda', 'finance', 'shopping', 'health', 'group', 'system')),
  title               text not null check (char_length(title) between 1 and 120),
  message             text check (char_length(message) <= 500),
  related_entity_type text check (char_length(related_entity_type) <= 40),
  related_entity_id   uuid,
  due_at              timestamptz,
  created_at          timestamptz not null default now(),
  read_at             timestamptz,
  dedupe_key          text check (char_length(dedupe_key) <= 200),
  constraint notifications_dedupe_per_recipient unique (recipient_user_id, dedupe_key)
);

comment on table public.notifications is
  'Notificações internas. Visíveis apenas ao destinatário. Não guardar conteúdo sensível no texto: '
  'abrir a origem revalida a permissão atual.';

create index notifications_recipient_created_idx
  on public.notifications (recipient_user_id, created_at desc);
create index notifications_recipient_unread_idx
  on public.notifications (recipient_user_id) where read_at is null;

-- -----------------------------------------------------------------------------
-- Feedback do Beta (sugestão, bug, comportamento inesperado)
-- -----------------------------------------------------------------------------
create table public.feedback_reports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  category    text not null check (category in ('suggestion', 'bug', 'unexpected_behavior')),
  module      text check (module in ('agenda', 'finance', 'shopping', 'health', 'notifications',
                                     'groups', 'settings', 'general')),
  description text not null check (char_length(btrim(description)) between 1 and 4000),
  status      text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'dismissed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index feedback_reports_user_created_idx on public.feedback_reports (user_id, created_at desc);
create index feedback_reports_status_idx on public.feedback_reports (status, created_at desc);

create trigger feedback_reports_set_updated_at
  before update on public.feedback_reports
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Auditoria de ações privilegiadas. Append-only; NUNCA gravar senhas, tokens
-- ou dados de módulos (saúde/financeiro) em metadata.
-- -----------------------------------------------------------------------------
create table public.admin_audit_log (
  id             uuid primary key default gen_random_uuid(),
  actor_user_id  uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  action         text not null check (action ~ '^[a-z][a-z0-9_.]{0,79}$'),
  result         text not null check (result in ('success', 'failure', 'denied')),
  metadata       jsonb not null default '{}'::jsonb
                   check (jsonb_typeof(metadata) = 'object' and octet_length(metadata::text) <= 4000),
  created_at     timestamptz not null default now()
);

create index admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index admin_audit_log_target_idx on public.admin_audit_log (target_user_id, created_at desc);

create function private.forbid_audit_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'admin_audit_log é somente inclusão (append-only).'
    using errcode = 'insufficient_privilege';
end;
$$;

revoke all on function private.forbid_audit_log_mutation() from public;

create trigger admin_audit_log_append_only
  before update or delete on public.admin_audit_log
  for each row execute function private.forbid_audit_log_mutation();

-- -----------------------------------------------------------------------------
-- Privilégios e RLS
-- -----------------------------------------------------------------------------
alter table public.notifications    enable row level security;
alter table public.feedback_reports enable row level security;
alter table public.admin_audit_log  enable row level security;

revoke all on public.notifications, public.feedback_reports, public.admin_audit_log
  from public, anon, authenticated;

grant all on public.notifications, public.feedback_reports to service_role;
-- Auditoria: service_role apenas insere e lê (sem update/delete).
grant select, insert on public.admin_audit_log to service_role;

-- Notificações: somente o destinatário lê. Marcar como lida: Etapa 4.
grant select on public.notifications to authenticated;
create policy notifications_select_own
  on public.notifications for select to authenticated
  using (recipient_user_id = (select auth.uid()));

-- Feedback: cada usuário vê somente os próprios envios. Envio: tela de Feedback.
grant select on public.feedback_reports to authenticated;
create policy feedback_reports_select_own
  on public.feedback_reports for select to authenticated
  using (user_id = (select auth.uid()));

-- admin_audit_log: sem política para authenticated = acesso negado.
-- Leitura pelo painel do superadmin (Etapa 9) via Edge Function com service_role.
