-- =============================================================================
-- Testes da Etapa 4B: lembretes individuais e motor de notificações.
--   A = dono   B = membro do grupo (evento de grupo)   C = fora
-- =============================================================================
\set ON_ERROR_STOP 1

begin;

create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.ok(p_condition boolean, p_description text) returns void
language plpgsql as $$
begin
  if p_condition is distinct from true then raise exception 'FALHOU: %', p_description; end if;
  raise notice 'ok - %', p_description;
end;
$$;

create function tests.is(p_actual bigint, p_expected bigint, p_description text) returns void
language plpgsql as $$
begin
  if p_actual is distinct from p_expected then
    raise exception 'FALHOU: % (esperado %, obtido %)', p_description, p_expected, p_actual;
  end if;
  raise notice 'ok - %', p_description;
end;
$$;

create function tests.throws(p_sql text, p_description text) returns void
language plpgsql as $$
declare
  v_failed boolean := false;
  v_message text;
begin
  begin
    execute p_sql;
  exception when others then
    v_failed := true;
    v_message := sqlerrm;
  end;
  if not v_failed then raise exception 'FALHOU: % (a instrução deveria ter sido negada)', p_description; end if;
  raise notice 'ok - % [%]', p_description, v_message;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

create function tests.as_user(p_user text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    format('{"sub":"00000000-0000-4000-8000-0000000005%s","role":"authenticated"}', p_user), true);
end;
$$;
grant execute on function tests.as_user(text) to authenticated;

-- Quantidade de linhas afetadas por uma instrução (RLS filtra em silêncio).
create function tests.rows(p_sql text) returns bigint
language plpgsql as $$
declare v_count bigint;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
grant execute on function tests.rows(text) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000005a1', 'a5@exemplo.test'),
  ('00000000-0000-4000-8000-0000000005b1', 'b5@exemplo.test'),
  ('00000000-0000-4000-8000-0000000005c1', 'c5@exemplo.test');
insert into public.profiles (id, display_name, must_change_password, beta_notice_version_accepted) values
  ('00000000-0000-4000-8000-0000000005a1', 'A', false, '2026.1'),
  ('00000000-0000-4000-8000-0000000005b1', 'B', false, '2026.1'),
  ('00000000-0000-4000-8000-0000000005c1', 'C', false, '2026.1');
insert into public.groups (id, name, owner_user_id)
  values ('50000000-0000-4000-8000-000000000001', 'Grupo Fictício', '00000000-0000-4000-8000-0000000005a1');
insert into public.group_memberships (group_id, user_id, role) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005a1', 'owner'),
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005b1', 'member');

-- Evento de grupo daqui a 4 dias, com 2 requisitos obrigatórios pendentes e 1 atendido
insert into public.agenda_events (id, owner_user_id, created_by_user_id, visibility, group_id, title, starts_at) values
  ('5e000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-0000000005a1',
   'group', '50000000-0000-4000-8000-000000000001', 'Manutenção da Pia', now() + interval '4 days'),
  ('5e000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000005a1', '00000000-0000-4000-8000-0000000005a1',
   'private', null, 'Privado de A', now() + interval '2 days');
insert into public.agenda_requirements (event_id, text, required, fulfilled_at, sort_order) values
  ('5e000000-0000-4000-8000-000000000001', 'Veda-Rosca', true, null, 1),
  ('5e000000-0000-4000-8000-000000000001', 'Joelho', true, null, 2),
  ('5e000000-0000-4000-8000-000000000001', 'Chave inglesa', true, now(), 3);

-- -----------------------------------------------------------------------------
-- Preferências individuais
-- -----------------------------------------------------------------------------
set local role authenticated;
select tests.as_user('a1');
insert into public.agenda_reminder_preferences (event_id, offset_minutes)
  values ('5e000000-0000-4000-8000-000000000001', 5760); -- 4 dias
insert into public.agenda_reminder_preferences (event_id, offset_minutes)
  values ('5e000000-0000-4000-8000-000000000002', 1440);
select tests.throws(
  $$insert into public.agenda_reminder_preferences (event_id, recipient_user_id, offset_minutes)
     values ('5e000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000005b1', 60)$$,
  'A não cria lembrete em nome de B (coluna sem privilégio)');

select tests.as_user('b1');
insert into public.agenda_reminder_preferences (event_id, offset_minutes)
  values ('5e000000-0000-4000-8000-000000000001', 60); -- B escolhe 1 hora
select tests.is((select count(*) from public.agenda_reminder_preferences), 1, 'B vê só o próprio lembrete');
select tests.is(tests.rows($$update public.agenda_reminder_preferences set enabled = false where offset_minutes = 5760$$), 0,
  'B não altera o lembrete de A');
select tests.is(tests.rows($$delete from public.agenda_reminder_preferences where offset_minutes = 5760$$), 0,
  'B não remove o lembrete de A');
select tests.throws(
  $$insert into public.agenda_reminder_preferences (event_id, offset_minutes) values ('5e000000-0000-4000-8000-000000000002', 60)$$,
  'B não cria lembrete em evento que não consegue ler');
select tests.throws($$select private.process_agenda_reminders()$$, 'usuário comum não executa o motor');

select tests.as_user('c1');
select tests.throws(
  $$insert into public.agenda_reminder_preferences (event_id, offset_minutes) values ('5e000000-0000-4000-8000-000000000001', 60)$$,
  'C não cria lembrete em evento de grupo alheio');
reset role;

-- -----------------------------------------------------------------------------
-- Motor
-- -----------------------------------------------------------------------------
select tests.is(private.process_agenda_reminders(), 1, 'gera o lembrete vencido de A (4 dias)');
select tests.is(private.process_agenda_reminders(), 0, 'executar de novo não duplica');
select tests.ok(
  (select message from public.notifications where recipient_user_id = '00000000-0000-4000-8000-0000000005a1')
    = 'Para Manutenção da Pia, faltam Veda-Rosca, Joelho. Atividade em 4 dia(s).',
  'mensagem contextual cita só requisitos pendentes');
select tests.is((select count(*) from public.notifications where recipient_user_id = '00000000-0000-4000-8000-0000000005b1'), 0,
  'lembrete de 1 hora de B ainda não venceu (preferências independentes)');

-- Lembrete de B vence 1h antes
select tests.is(private.process_agenda_reminders(now() + interval '4 days' - interval '59 minutes'), 1,
  'no horário de B, gera só o lembrete de B');

-- Cancela o evento privado de A (lembrete de 1 dia venceria junto)
update public.agenda_events set status = 'cancelled' where id = '5e000000-0000-4000-8000-000000000002';

-- Remarcar: novo horário gera novo lembrete; o antigo não se repete
update public.agenda_events set starts_at = starts_at + interval '1 day' where id = '5e000000-0000-4000-8000-000000000001';
select tests.is(private.process_agenda_reminders(now() + interval '1 day'), 1, 'evento remarcado gera o lembrete do novo horário');
select tests.is(private.process_agenda_reminders(now() + interval '1 day'), 0, 'e não duplica');

-- Cancelado não gera (o privado de A foi cancelado antes do remarcamento)
select tests.is(private.process_agenda_reminders(now() + interval '1 day' + interval '10 minutes'), 0, 'evento cancelado não gera lembrete');

-- Ex-membro não recebe avisos novos
update public.agenda_events set starts_at = now() + interval '10 days' where id = '5e000000-0000-4000-8000-000000000001';
update public.group_memberships set status = 'left', left_at = now() where user_id = '00000000-0000-4000-8000-0000000005b1';
select tests.is(
  (select private.process_agenda_reminders(now() + interval '10 days' - interval '30 minutes'))
  + (select count(*)::int from public.notifications where recipient_user_id = '00000000-0000-4000-8000-0000000005b1'
       and due_at > now() + interval '9 days'),
  0, 'ex-membro não recebe lembretes novos');

-- -----------------------------------------------------------------------------
-- Central: destinatário lê e marca como lida; nada além disso
-- -----------------------------------------------------------------------------
set local role authenticated;
select tests.as_user('a1');
select tests.is((select count(*) from public.notifications), 2, 'A vê só as próprias notificações');
select tests.is(tests.rows($$update public.notifications set read_at = now() where read_at is null$$), 2, 'A marca como lidas');
select tests.throws($$update public.notifications set title = 'x'$$, 'A não altera o conteúdo da notificação');
select tests.throws($$delete from public.notifications$$, 'A não exclui notificações');
select tests.as_user('c1');
select tests.is((select count(*) from public.notifications), 0, 'C não vê notificações alheias');
select tests.is(tests.rows($$update public.notifications set read_at = now()$$), 0, 'C não marca notificações alheias');
reset role;

-- Exclusão do evento remove preferências (notificações antigas ficam; abrir revalida o acesso)
delete from public.agenda_events where id = '5e000000-0000-4000-8000-000000000001';
select tests.is((select count(*) from public.agenda_reminder_preferences where event_id = '5e000000-0000-4000-8000-000000000001'), 0,
  'preferências removidas com o evento');

rollback;
