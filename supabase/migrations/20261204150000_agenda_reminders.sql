-- =============================================================================
-- Etapa 4B · Lembretes individuais da Agenda e motor de notificações internas.
-- Sem e-mail/push: as notificações ficam no banco e aparecem dentro do app.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Preferências de lembrete: cada pessoa configura as SUAS, apenas em
--    eventos que consegue ler. Não altera a preferência de mais ninguém.
-- -----------------------------------------------------------------------------
create table public.agenda_reminder_preferences (
  id                uuid primary key default gen_random_uuid(),
  event_id          uuid not null references public.agenda_events (id) on delete cascade,
  recipient_user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Antecedência em minutos (0 = no horário; máx. 30 dias).
  offset_minutes    integer not null check (offset_minutes between 0 and 43200),
  enabled           boolean not null default true,
  created_at        timestamptz not null default now(),
  constraint agenda_reminder_unique unique (event_id, recipient_user_id, offset_minutes)
);

create index agenda_reminder_recipient_idx on public.agenda_reminder_preferences (recipient_user_id);

alter table public.agenda_reminder_preferences enable row level security;

create policy agenda_reminders_select on public.agenda_reminder_preferences
  for select to authenticated
  using (recipient_user_id = (select auth.uid()) and private.can_read_agenda_event(event_id));

create policy agenda_reminders_insert on public.agenda_reminder_preferences
  for insert to authenticated
  with check (recipient_user_id = (select auth.uid()) and private.can_read_agenda_event(event_id));

create policy agenda_reminders_update on public.agenda_reminder_preferences
  for update to authenticated
  using (recipient_user_id = (select auth.uid()) and private.can_read_agenda_event(event_id))
  with check (recipient_user_id = (select auth.uid()));

create policy agenda_reminders_delete on public.agenda_reminder_preferences
  for delete to authenticated
  using (recipient_user_id = (select auth.uid()));

revoke all on public.agenda_reminder_preferences from anon, authenticated;
grant select, delete on public.agenda_reminder_preferences to authenticated;
grant insert (event_id, offset_minutes, enabled) on public.agenda_reminder_preferences to authenticated;
grant update (enabled) on public.agenda_reminder_preferences to authenticated;
grant select, insert, update, delete on public.agenda_reminder_preferences to service_role;

-- -----------------------------------------------------------------------------
-- 2. Notificações: o destinatário só pode marcar como lida.
-- -----------------------------------------------------------------------------
create policy notifications_update_own
  on public.notifications for update to authenticated
  using (recipient_user_id = (select auth.uid()) and private.is_onboarded())
  with check (recipient_user_id = (select auth.uid()));

grant update (read_at) on public.notifications to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Acesso de um usuário QUALQUER a um evento (o motor roda sem JWT).
-- -----------------------------------------------------------------------------
create function private.user_can_read_agenda_event(p_user_id uuid, p_event_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.agenda_events e
    join public.profiles p on p.id = p_user_id
    where e.id = p_event_id
      and p.status = 'active'
      and p.must_change_password = false
      and (
        e.owner_user_id = p_user_id
        or (
          e.visibility = 'group'
          and exists (
            select 1 from public.group_memberships m
            join public.groups g on g.id = m.group_id and g.status = 'active'
            where m.group_id = e.group_id and m.user_id = p_user_id and m.status = 'active'
          )
        )
        or (
          e.visibility = 'selected'
          and exists (
            select 1 from public.agenda_event_shares s
            where s.event_id = e.id and s.user_id = p_user_id
          )
        )
      )
  );
$$;

revoke all on function private.user_can_read_agenda_event(uuid, uuid) from public;

-- "em 4 dias", "em 3 horas", "em 20 minutos", "agora"
create function private.relative_time_pt(p_interval interval)
returns text
language sql immutable set search_path = ''
as $$
  select case
    when p_interval < interval '1 minute' then 'agora'
    when p_interval < interval '1 hour' then
      'em ' || ceil(extract(epoch from p_interval) / 60)::int || ' minuto(s)'
    when p_interval < interval '1 day' then
      'em ' || round(extract(epoch from p_interval) / 3600)::int || ' hora(s)'
    else 'em ' || round(extract(epoch from p_interval) / 86400)::int || ' dia(s)'
  end;
$$;

revoke all on function private.relative_time_pt(interval) from public;

-- -----------------------------------------------------------------------------
-- 4. Motor: gera UMA notificação por (destinatário, evento, antecedência,
--    horário do evento). Reexecutar não duplica (unique dedupe_key);
--    remarcar o evento gera os lembretes do NOVO horário; cancelado,
--    concluído, excluído ou sem acesso atual não gera nada.
--    Janela de 1 dia evita "lembretes atrasados" de configurações antigas.
-- -----------------------------------------------------------------------------
create function private.process_agenda_reminders(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.notifications
    (recipient_user_id, category, title, message, related_entity_type, related_entity_id, due_at, dedupe_key)
  select
    r.recipient_user_id,
    'agenda',
    left('Lembrete: ' || e.title, 120),
    left(
      case
        when pending.items is not null
          then 'Para ' || e.title || ', faltam ' || pending.items || '. Atividade '
        else 'Atividade '
      end
      || private.relative_time_pt(e.starts_at - p_now) || '.',
      500
    ),
    'agenda_event',
    e.id,
    e.starts_at - make_interval(mins => r.offset_minutes),
    format('agenda:%s:%s:%s', e.id, r.offset_minutes, extract(epoch from e.starts_at)::bigint)
  from public.agenda_reminder_preferences r
  join public.agenda_events e on e.id = r.event_id
  left join lateral (
    select string_agg(q.text, ', ' order by q.sort_order) as items
    from (
      select req.text, req.sort_order
      from public.agenda_requirements req
      where req.event_id = e.id and req.required and req.fulfilled_at is null
      order by req.sort_order
      limit 5
    ) q
  ) pending on true
  where r.enabled
    and e.status = 'planned'
    and e.starts_at - make_interval(mins => r.offset_minutes) <= p_now
    and e.starts_at - make_interval(mins => r.offset_minutes) > p_now - interval '1 day'
    and e.starts_at > p_now - interval '1 hour'
    and private.user_can_read_agenda_event(r.recipient_user_id, e.id)
  on conflict (recipient_user_id, dedupe_key) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function private.process_agenda_reminders(timestamptz) from public;
grant execute on function private.process_agenda_reminders(timestamptz) to service_role;

-- -----------------------------------------------------------------------------
-- 5. Agendamento server-side (Supabase Cron / pg_cron), a cada 5 minutos.
--    Só onde a extensão existe (no Postgres de testes ela não existe).
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    if exists (select 1 from cron.job where jobname = 'agenda-reminders') then
      perform cron.unschedule('agenda-reminders');
    end if;
    perform cron.schedule('agenda-reminders', '*/5 * * * *', 'select private.process_agenda_reminders()');
  else
    raise notice 'pg_cron indisponível: agendamento não criado (esperado em testes locais).';
  end if;
end;
$$;
