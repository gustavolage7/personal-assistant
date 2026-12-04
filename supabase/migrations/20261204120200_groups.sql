-- =============================================================================
-- Etapa 1 · Grupos, memberships, convites e perfis gerenciados (schema-base).
--
-- Somente LEITURA é liberada agora. Criação de grupos, convites, aceite,
-- saída e guardiões serão operações server-side validadas (Etapa 8).
-- =============================================================================

create table public.groups (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  owner_user_id uuid not null references auth.users (id) on delete restrict,
  status        text not null default 'active' check (status in ('active', 'archived')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index groups_owner_user_id_idx on public.groups (owner_user_id);

create trigger groups_set_updated_at
  before update on public.groups
  for each row execute function private.set_updated_at();

-- Histórico de participação: uma pessoa pode entrar/sair várias vezes, mas só
-- pode ter UMA membership ativa por grupo.
create table public.group_memberships (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'admin', 'member')),
  status     text not null default 'active' check (status in ('active', 'left', 'removed')),
  joined_at  timestamptz not null default now(),
  left_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint group_memberships_left_at_consistent check ((status = 'active') = (left_at is null))
);

create unique index group_memberships_one_active_idx
  on public.group_memberships (group_id, user_id) where status = 'active';
create index group_memberships_user_active_idx
  on public.group_memberships (user_id) where status = 'active';

create trigger group_memberships_set_updated_at
  before update on public.group_memberships
  for each row execute function private.set_updated_at();

-- Convites apenas para contas JÁ existentes; exigem aceite do convidado.
create table public.group_invitations (
  id                 uuid primary key default gen_random_uuid(),
  group_id           uuid not null references public.groups (id) on delete cascade,
  invitee_user_id    uuid not null references auth.users (id) on delete cascade,
  invited_by_user_id uuid not null references auth.users (id) on delete cascade,
  status             text not null default 'pending'
                       check (status in ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  expires_at         timestamptz not null,
  responded_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint group_invitations_not_self check (invitee_user_id <> invited_by_user_id)
);

create unique index group_invitations_one_pending_idx
  on public.group_invitations (group_id, invitee_user_id) where status = 'pending';
create index group_invitations_invitee_pending_idx
  on public.group_invitations (invitee_user_id) where status = 'pending';

create trigger group_invitations_set_updated_at
  before update on public.group_invitations
  for each row execute function private.set_updated_at();

-- Perfil gerenciado (ex.: dependente fictício): sem login e sem senha.
create table public.managed_profiles (
  id                 uuid primary key default gen_random_uuid(),
  group_id           uuid not null references public.groups (id) on delete restrict,
  display_name       text not null check (char_length(btrim(display_name)) between 1 and 80),
  status             text not null default 'active' check (status in ('active', 'archived')),
  created_by_user_id uuid not null references auth.users (id) on delete restrict,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index managed_profiles_group_id_idx on public.managed_profiles (group_id);

create trigger managed_profiles_set_updated_at
  before update on public.managed_profiles
  for each row execute function private.set_updated_at();

-- Responsáveis autorizados. Permissão hierárquica: read < edit < manage.
create table public.managed_profile_guardians (
  managed_profile_id uuid not null references public.managed_profiles (id) on delete cascade,
  user_id            uuid not null references auth.users (id) on delete cascade,
  permission         text not null default 'read' check (permission in ('read', 'edit', 'manage')),
  status             text not null default 'active' check (status in ('active', 'revoked')),
  granted_by_user_id uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  primary key (managed_profile_id, user_id)
);

create index managed_profile_guardians_user_active_idx
  on public.managed_profile_guardians (user_id) where status = 'active';

create trigger managed_profile_guardians_set_updated_at
  before update on public.managed_profile_guardians
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Helpers de autorização (SECURITY DEFINER para evitar recursão de RLS).
-- Regras: search_path vazio, nomes qualificados, sempre baseados em auth.uid()
-- (nunca em um user_id vindo do cliente), EXECUTE apenas para authenticated.
-- -----------------------------------------------------------------------------

-- Membership ATIVA do usuário atual em um grupo ativo.
create function private.is_active_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_memberships gm
    join public.groups g on g.id = gm.group_id
    where gm.group_id = p_group_id
      and gm.user_id = (select auth.uid())
      and gm.status = 'active'
      and g.status = 'active'
  );
$$;

-- Usuário atual é owner/admin ATIVO do grupo (papel de grupo, não de plataforma).
create function private.is_group_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_memberships gm
    join public.groups g on g.id = gm.group_id
    where gm.group_id = p_group_id
      and gm.user_id = (select auth.uid())
      and gm.status = 'active'
      and gm.role in ('owner', 'admin')
      and g.status = 'active'
  );
$$;

-- Usuário atual é responsável ativo pelo perfil gerenciado e continua membro
-- ativo do grupo do perfil. Ex.: is_active_guardian(id, 'edit').
create function private.is_active_guardian(p_managed_profile_id uuid, p_min_permission text default 'read')
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.managed_profile_guardians mpg
    join public.managed_profiles mp on mp.id = mpg.managed_profile_id
    join public.group_memberships gm
      on gm.group_id = mp.group_id and gm.user_id = mpg.user_id and gm.status = 'active'
    where mpg.managed_profile_id = p_managed_profile_id
      and mpg.user_id = (select auth.uid())
      and mpg.status = 'active'
      and mp.status = 'active'
      and array_position(array['read', 'edit', 'manage'], mpg.permission)
          >= array_position(array['read', 'edit', 'manage'], p_min_permission)
  );
$$;

-- Usuário atual administra o grupo ao qual o perfil gerenciado pertence.
create function private.is_managed_profile_group_admin(p_managed_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.managed_profiles mp
    where mp.id = p_managed_profile_id
      and private.is_group_admin(mp.group_id)
  );
$$;

-- Base do contrato canRead para registros de módulos (Etapas 4–7):
-- proprietário OU visibilidade de grupo com membership ativa. A visibilidade
-- 'selected' é verificada por cada módulo em sua tabela de concessões tipada
-- (ex.: agenda_event_shares), compondo:  can_read_shared_record(...) OR EXISTS(share).
create function private.can_read_shared_record(
  p_owner_user_id uuid,
  p_visibility public.record_visibility,
  p_group_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_owner_user_id = (select auth.uid())
    or (
      p_visibility = 'group'
      and p_group_id is not null
      and private.is_active_group_member(p_group_id)
    );
$$;

revoke all on function private.is_active_group_member(uuid) from public;
revoke all on function private.is_group_admin(uuid) from public;
revoke all on function private.is_active_guardian(uuid, text) from public;
revoke all on function private.is_managed_profile_group_admin(uuid) from public;
revoke all on function private.can_read_shared_record(uuid, public.record_visibility, uuid) from public;

grant execute on function private.is_active_group_member(uuid) to authenticated, service_role;
grant execute on function private.is_group_admin(uuid) to authenticated, service_role;
grant execute on function private.is_active_guardian(uuid, text) to authenticated, service_role;
grant execute on function private.is_managed_profile_group_admin(uuid) to authenticated, service_role;
grant execute on function private.can_read_shared_record(uuid, public.record_visibility, uuid)
  to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Privilégios e RLS (somente leitura nesta etapa)
-- -----------------------------------------------------------------------------
alter table public.groups                    enable row level security;
alter table public.group_memberships         enable row level security;
alter table public.group_invitations         enable row level security;
alter table public.managed_profiles          enable row level security;
alter table public.managed_profile_guardians enable row level security;

revoke all on public.groups, public.group_memberships, public.group_invitations,
              public.managed_profiles, public.managed_profile_guardians
  from public, anon, authenticated;

grant all on public.groups, public.group_memberships, public.group_invitations,
             public.managed_profiles, public.managed_profile_guardians
  to service_role;

grant select on public.groups, public.group_memberships, public.group_invitations,
                public.managed_profiles, public.managed_profile_guardians
  to authenticated;

-- Grupo visível apenas a membros ativos.
create policy groups_select_active_members
  on public.groups for select to authenticated
  using (private.is_active_group_member(id));

-- Memberships: as próprias (inclusive históricas) e as dos grupos em que é membro ativo.
create policy group_memberships_select
  on public.group_memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.is_active_group_member(group_id));

-- Convites: o convidado vê os seus; admins do grupo veem os do grupo.
create policy group_invitations_select
  on public.group_invitations for select to authenticated
  using (invitee_user_id = (select auth.uid()) or private.is_group_admin(group_id));

-- Perfis gerenciados: responsáveis ativos e admins do grupo. Membros comuns não.
create policy managed_profiles_select
  on public.managed_profiles for select to authenticated
  using (private.is_active_guardian(id) or private.is_group_admin(group_id));

create policy managed_profile_guardians_select
  on public.managed_profile_guardians for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_managed_profile_group_admin(managed_profile_id)
  );
