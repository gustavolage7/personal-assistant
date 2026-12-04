-- =============================================================================
-- Etapa 1 · Identidade: avisos do Beta, perfis e superadministradores.
--
-- Identidade = auth.users (Supabase Auth). NÃO existe tabela própria de senhas.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Aviso do Beta versionado (texto publicado na Etapa 3)
-- -----------------------------------------------------------------------------
create table public.beta_notice_versions (
  version      text primary key check (version ~ '^[0-9A-Za-z._-]{1,32}$'),
  text         text not null check (char_length(text) between 1 and 10000),
  published_at timestamptz,
  created_at   timestamptz not null default now()
);

comment on table public.beta_notice_versions is
  'Versões do aviso de ambiente experimental. Leitura: autenticados (somente publicadas). Escrita: somente migration/service_role.';

create table public.beta_notice_acceptances (
  user_id     uuid not null references auth.users (id) on delete cascade,
  version     text not null references public.beta_notice_versions (version) on update cascade on delete restrict,
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);

comment on table public.beta_notice_acceptances is
  'Registro de aceite do aviso por usuário e versão. Gravação via operação server-side (Etapa 3).';

-- -----------------------------------------------------------------------------
-- Perfis
-- -----------------------------------------------------------------------------
create table public.profiles (
  id                           uuid primary key references auth.users (id) on delete cascade,
  display_name                 text not null check (char_length(btrim(display_name)) between 1 and 80),
  timezone                     text not null default 'America/Sao_Paulo' check (char_length(timezone) between 1 and 64),
  status                       text not null default 'active' check (status in ('active', 'blocked')),
  must_change_password         boolean not null default true,
  beta_notice_version_accepted text references public.beta_notice_versions (version) on update cascade on delete set null,
  created_at                   timestamptz not null default now(),
  updated_at                   timestamptz not null default now()
);

comment on table public.profiles is
  'Perfil de cada conta autenticada. O próprio usuário lê seu perfil e altera apenas display_name e timezone. '
  'status, must_change_password e beta_notice_version_accepted só mudam por operação server-side.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Superadministradores da plataforma (separado de papéis de grupo)
-- -----------------------------------------------------------------------------
create table public.platform_admins (
  user_id    uuid primary key references auth.users (id) on delete restrict,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users (id) on delete set null,
  note       text check (char_length(note) <= 200)
);

comment on table public.platform_admins is
  'Superadministradores do Beta. Provisionamento SOMENTE por migration/script seguro (service_role). '
  'Ser superadmin NÃO concede leitura de dados privados de outros usuários.';

-- Impede remover o último superadministrador por engano.
create function private.prevent_last_platform_admin_removal()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.platform_admins) <= 1 then
    raise exception 'Não é permitido remover o último superadministrador da plataforma.'
      using errcode = 'check_violation';
  end if;
  return old;
end;
$$;

revoke all on function private.prevent_last_platform_admin_removal() from public;

create trigger platform_admins_keep_last
  before delete on public.platform_admins
  for each row execute function private.prevent_last_platform_admin_removal();

-- O usuário autenticado é superadministrador? (verificação no banco, Etapas 2 e 9)
create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins pa where pa.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_platform_admin() from public;
grant execute on function private.is_platform_admin() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Privilégios e RLS
-- -----------------------------------------------------------------------------
alter table public.beta_notice_versions    enable row level security;
alter table public.beta_notice_acceptances enable row level security;
alter table public.profiles                enable row level security;
alter table public.platform_admins         enable row level security;

revoke all on public.beta_notice_versions, public.beta_notice_acceptances,
              public.profiles, public.platform_admins
  from public, anon, authenticated;

grant all on public.beta_notice_versions, public.beta_notice_acceptances,
             public.profiles, public.platform_admins
  to service_role;

-- beta_notice_versions: autenticados leem apenas versões publicadas.
grant select on public.beta_notice_versions to authenticated;
create policy beta_notice_versions_select_published
  on public.beta_notice_versions for select to authenticated
  using (published_at is not null and published_at <= now());

-- beta_notice_acceptances: cada um lê os próprios aceites. Gravação: Etapa 3 (server-side).
grant select on public.beta_notice_acceptances to authenticated;
create policy beta_notice_acceptances_select_own
  on public.beta_notice_acceptances for select to authenticated
  using (user_id = (select auth.uid()));

-- profiles: leitura e atualização somente do próprio perfil.
-- Atualização restrita por coluna: flags privilegiadas não são graváveis.
grant select on public.profiles to authenticated;
grant update (display_name, timezone) on public.profiles to authenticated;

create policy profiles_select_own
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- platform_admins: o usuário só consegue ver a própria linha (saber se é admin).
grant select on public.platform_admins to authenticated;
create policy platform_admins_select_self
  on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));
