-- =============================================================================
-- Etapa 4A · Agenda: eventos, requisitos de preparação e ACL-base.
-- Privado por padrão; 'group' = membros ativos do grupo leem; 'selected' =
-- pessoas com concessão explícita (read|edit). Todo acesso exige o primeiro
-- acesso concluído (private.is_onboarded).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tabelas
-- -----------------------------------------------------------------------------
create table public.agenda_events (
  id                         uuid primary key default gen_random_uuid(),
  owner_user_id              uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_managed_profile_id uuid references public.managed_profiles (id) on delete set null,
  created_by_user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  group_id                   uuid references public.groups (id) on delete set null,
  visibility                 public.record_visibility not null default 'private',
  title                      text not null check (char_length(btrim(title)) between 1 and 120),
  description                text check (char_length(description) <= 2000),
  location                   text check (char_length(location) <= 200),
  starts_at                  timestamptz not null,
  ends_at                    timestamptz,
  all_day                    boolean not null default false,
  timezone                   text not null default 'America/Sao_Paulo',
  reason                     text check (char_length(reason) <= 1000),
  -- Ciclo de vida gravado. "Preparação pendente" e "pronto" são CALCULADOS a
  -- partir dos requisitos; "concluído" só por ação explícita (doc 04).
  status                     text not null default 'planned' check (status in ('planned', 'done', 'cancelled')),
  kind                       text not null default 'simple' check (kind in ('simple', 'complete')),
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now(),
  constraint agenda_events_ends_after_start check (ends_at is null or ends_at >= starts_at),
  constraint agenda_events_group_visibility check (visibility <> 'group' or group_id is not null)
);

create index agenda_events_owner_starts_idx on public.agenda_events (owner_user_id, starts_at);
create index agenda_events_group_idx on public.agenda_events (group_id) where group_id is not null;

create trigger agenda_events_set_updated_at
  before update on public.agenda_events
  for each row execute function private.set_updated_at();

create table public.agenda_requirements (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references public.agenda_events (id) on delete cascade,
  text         text not null check (char_length(btrim(text)) between 1 and 200),
  quantity     numeric(12, 3) check (quantity is null or quantity > 0),
  unit         text check (char_length(unit) <= 30),
  required     boolean not null default true,
  fulfilled_at timestamptz,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index agenda_requirements_event_idx on public.agenda_requirements (event_id, sort_order);

create trigger agenda_requirements_set_updated_at
  before update on public.agenda_requirements
  for each row execute function private.set_updated_at();

-- Concessões tipadas do módulo (sem ACL polimórfica).
create table public.agenda_event_shares (
  event_id   uuid not null references public.agenda_events (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  permission public.share_permission not null default 'read',
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index agenda_event_shares_user_idx on public.agenda_event_shares (user_id);

alter table public.agenda_events enable row level security;
alter table public.agenda_requirements enable row level security;
alter table public.agenda_event_shares enable row level security;

-- -----------------------------------------------------------------------------
-- 2. Helpers (SECURITY DEFINER evita recursão de RLS entre as tabelas)
-- -----------------------------------------------------------------------------
create function private.shares_active_group(p_user_a uuid, p_user_b uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.group_memberships a
    join public.group_memberships b on b.group_id = a.group_id
    join public.groups g on g.id = a.group_id and g.status = 'active'
    where a.user_id = p_user_a and a.status = 'active'
      and b.user_id = p_user_b and b.status = 'active'
  );
$$;

-- Concessão explícita do usuário atual sobre o evento ('read' aceita 'edit').
create function private.has_agenda_share(p_event_id uuid, p_min_permission public.share_permission default 'read')
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agenda_event_shares s
    where s.event_id = p_event_id
      and s.user_id = (select auth.uid())
      and (p_min_permission = 'read' or s.permission = 'edit')
  );
$$;

create function private.can_read_agenda_event(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_onboarded() and exists (
    select 1 from public.agenda_events e
    where e.id = p_event_id
      and (
        private.can_read_shared_record(e.owner_user_id, e.visibility, e.group_id)
        or (
          e.visibility = 'selected'
          and exists (
            select 1 from public.agenda_event_shares s
            where s.event_id = e.id and s.user_id = (select auth.uid())
          )
        )
      )
  );
$$;

create function private.can_edit_agenda_event(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_onboarded() and exists (
    select 1 from public.agenda_events e
    where e.id = p_event_id
      and (
        e.owner_user_id = (select auth.uid())
        or (
          e.visibility = 'selected'
          and exists (
            select 1 from public.agenda_event_shares s
            where s.event_id = e.id and s.user_id = (select auth.uid()) and s.permission = 'edit'
          )
        )
      )
  );
$$;

create function private.is_agenda_event_owner(p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agenda_events e
    where e.id = p_event_id and e.owner_user_id = (select auth.uid())
  );
$$;

revoke all on function private.shares_active_group(uuid, uuid) from public;
revoke all on function private.has_agenda_share(uuid, public.share_permission) from public;
revoke all on function private.can_read_agenda_event(uuid) from public;
revoke all on function private.can_edit_agenda_event(uuid) from public;
revoke all on function private.is_agenda_event_owner(uuid) from public;
grant execute on function private.shares_active_group(uuid, uuid) to authenticated, service_role;
grant execute on function private.has_agenda_share(uuid, public.share_permission) to authenticated, service_role;
grant execute on function private.can_read_agenda_event(uuid) to authenticated, service_role;
grant execute on function private.can_edit_agenda_event(uuid) to authenticated, service_role;
grant execute on function private.is_agenda_event_owner(uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Integridade de autoria: dono/criador vêm do JWT e são imutáveis; só o
--    dono altera quem pode ver (visibilidade, grupo, perfil gerenciado).
-- -----------------------------------------------------------------------------
create function private.guard_agenda_event()
returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    if v_uid is not null then
      new.owner_user_id := v_uid;
      new.created_by_user_id := v_uid;
    end if;
    return new;
  end if;

  if new.owner_user_id is distinct from old.owner_user_id
     or new.created_by_user_id is distinct from old.created_by_user_id then
    raise exception 'O dono do evento não pode ser alterado.' using errcode = 'insufficient_privilege';
  end if;

  if v_uid is not null and v_uid <> old.owner_user_id and (
       new.visibility is distinct from old.visibility
       or new.group_id is distinct from old.group_id
       or new.subject_managed_profile_id is distinct from old.subject_managed_profile_id
     ) then
    raise exception 'Somente o dono altera o compartilhamento do evento.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

revoke all on function private.guard_agenda_event() from public;

create trigger agenda_events_guard
  before insert or update on public.agenda_events
  for each row execute function private.guard_agenda_event();

-- -----------------------------------------------------------------------------
-- 4. Políticas
-- -----------------------------------------------------------------------------
-- Políticas de agenda_events avaliam as COLUNAS da linha (não buscam pelo id):
-- na mesma instrução, a linha recém-gravada ainda não é visível às funções.
create policy agenda_events_select on public.agenda_events
  for select to authenticated
  using (
    private.is_onboarded()
    and (
      private.can_read_shared_record(owner_user_id, visibility, group_id)
      or (visibility = 'selected' and private.has_agenda_share(id, 'read'))
    )
  );

create policy agenda_events_insert on public.agenda_events
  for insert to authenticated
  with check (
    private.is_onboarded()
    and owner_user_id = (select auth.uid())
    and (group_id is null or private.is_active_group_member(group_id))
    and (subject_managed_profile_id is null or private.is_active_guardian(subject_managed_profile_id, 'edit'))
  );

create policy agenda_events_update on public.agenda_events
  for update to authenticated
  using (
    private.is_onboarded()
    and (
      owner_user_id = (select auth.uid())
      or (visibility = 'selected' and private.has_agenda_share(id, 'edit'))
    )
  )
  with check (
    (group_id is null or private.is_active_group_member(group_id))
    and (subject_managed_profile_id is null or private.is_active_guardian(subject_managed_profile_id, 'edit'))
  );

create policy agenda_events_delete on public.agenda_events
  for delete to authenticated
  using (private.is_onboarded() and owner_user_id = (select auth.uid()));

create policy agenda_requirements_select on public.agenda_requirements
  for select to authenticated
  using (private.can_read_agenda_event(event_id));

create policy agenda_requirements_insert on public.agenda_requirements
  for insert to authenticated
  with check (private.can_edit_agenda_event(event_id));

create policy agenda_requirements_update on public.agenda_requirements
  for update to authenticated
  using (private.can_edit_agenda_event(event_id))
  with check (private.can_edit_agenda_event(event_id));

create policy agenda_requirements_delete on public.agenda_requirements
  for delete to authenticated
  using (private.can_edit_agenda_event(event_id));

create policy agenda_event_shares_select on public.agenda_event_shares
  for select to authenticated
  using (
    private.is_onboarded()
    and (user_id = (select auth.uid()) or private.is_agenda_event_owner(event_id))
  );

create policy agenda_event_shares_insert on public.agenda_event_shares
  for insert to authenticated
  with check (
    private.is_onboarded()
    and private.is_agenda_event_owner(event_id)
    and user_id <> (select auth.uid())
    and private.shares_active_group((select auth.uid()), user_id)
  );

create policy agenda_event_shares_update on public.agenda_event_shares
  for update to authenticated
  using (private.is_onboarded() and private.is_agenda_event_owner(event_id))
  with check (private.is_agenda_event_owner(event_id));

create policy agenda_event_shares_delete on public.agenda_event_shares
  for delete to authenticated
  using (private.is_onboarded() and private.is_agenda_event_owner(event_id));

-- -----------------------------------------------------------------------------
-- 5. Privilégios mínimos (anon nada; colunas de autoria não são graváveis)
-- -----------------------------------------------------------------------------
revoke all on public.agenda_events, public.agenda_requirements, public.agenda_event_shares from anon, authenticated;

grant select, delete on public.agenda_events to authenticated;
grant insert (subject_managed_profile_id, group_id, visibility, title, description, location,
              starts_at, ends_at, all_day, timezone, reason, status, kind)
  on public.agenda_events to authenticated;
grant update (subject_managed_profile_id, group_id, visibility, title, description, location,
              starts_at, ends_at, all_day, timezone, reason, status, kind)
  on public.agenda_events to authenticated;

grant select, delete on public.agenda_requirements to authenticated;
grant insert (event_id, text, quantity, unit, required, fulfilled_at, sort_order)
  on public.agenda_requirements to authenticated;
grant update (text, quantity, unit, required, fulfilled_at, sort_order)
  on public.agenda_requirements to authenticated;

grant select, delete on public.agenda_event_shares to authenticated;
grant insert (event_id, user_id, permission) on public.agenda_event_shares to authenticated;
grant update (permission) on public.agenda_event_shares to authenticated;

grant select, insert, update, delete on public.agenda_events, public.agenda_requirements,
  public.agenda_event_shares to service_role;

-- -----------------------------------------------------------------------------
-- 6. Salvar evento + requisitos numa transação (SECURITY INVOKER: RLS vale).
--    Requisitos com id são atualizados (preservando "atendido"), sem id são
--    criados, e os ausentes da lista são removidos.
-- -----------------------------------------------------------------------------
create function public.save_agenda_event(p_event_id uuid, p_event jsonb, p_requirements jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id      uuid;
  v_req     jsonb;
  v_req_id  uuid;
  v_keep    uuid[] := '{}';
  v_order   integer := 0;
begin
  if p_event_id is null then
    insert into public.agenda_events
      (title, description, location, starts_at, ends_at, all_day, timezone, reason, kind)
    values (
      p_event ->> 'title',
      nullif(p_event ->> 'description', ''),
      nullif(p_event ->> 'location', ''),
      (p_event ->> 'starts_at')::timestamptz,
      nullif(p_event ->> 'ends_at', '')::timestamptz,
      coalesce((p_event ->> 'all_day')::boolean, false),
      coalesce(p_event ->> 'timezone', 'America/Sao_Paulo'),
      nullif(p_event ->> 'reason', ''),
      coalesce(p_event ->> 'kind', 'simple')
    )
    returning id into v_id;
  else
    update public.agenda_events
       set title       = p_event ->> 'title',
           description = nullif(p_event ->> 'description', ''),
           location    = nullif(p_event ->> 'location', ''),
           starts_at   = (p_event ->> 'starts_at')::timestamptz,
           ends_at     = nullif(p_event ->> 'ends_at', '')::timestamptz,
           all_day     = coalesce((p_event ->> 'all_day')::boolean, false),
           timezone    = coalesce(p_event ->> 'timezone', timezone),
           reason      = nullif(p_event ->> 'reason', ''),
           kind        = coalesce(p_event ->> 'kind', kind)
     where id = p_event_id
    returning id into v_id;

    if v_id is null then
      raise exception 'Evento não encontrado ou sem permissão.' using errcode = 'insufficient_privilege';
    end if;
  end if;

  if p_requirements is not null then
    for v_req in select value from jsonb_array_elements(p_requirements) loop
      v_order := v_order + 1;
      v_req_id := null;
      if nullif(v_req ->> 'id', '') is not null then
        update public.agenda_requirements
           set text       = v_req ->> 'text',
               quantity   = nullif(v_req ->> 'quantity', '')::numeric,
               unit       = nullif(v_req ->> 'unit', ''),
               required   = coalesce((v_req ->> 'required')::boolean, true),
               sort_order = v_order
         where id = (v_req ->> 'id')::uuid and event_id = v_id
        returning id into v_req_id;
        if v_req_id is null then
          raise exception 'Requisito inválido.' using errcode = 'invalid_parameter_value';
        end if;
      else
        insert into public.agenda_requirements (event_id, text, quantity, unit, required, sort_order)
        values (
          v_id,
          v_req ->> 'text',
          nullif(v_req ->> 'quantity', '')::numeric,
          nullif(v_req ->> 'unit', ''),
          coalesce((v_req ->> 'required')::boolean, true),
          v_order
        )
        returning id into v_req_id;
      end if;
      v_keep := v_keep || v_req_id;
    end loop;

    delete from public.agenda_requirements
     where event_id = v_id and id <> all (v_keep);
  end if;

  return v_id;
end;
$$;

revoke all on function public.save_agenda_event(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_agenda_event(uuid, jsonb, jsonb) to authenticated;
