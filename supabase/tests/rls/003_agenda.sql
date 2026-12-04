-- =============================================================================
-- Testes da Etapa 4A: Agenda (eventos, requisitos, compartilhamento-base).
-- Dados 100% fictícios.
--   A = dono dos eventos, membro do grupo G
--   B = membro ativo de G          C = fora de G
--   D = ex-membro de G             E = ainda não concluiu o primeiro acesso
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
    format('{"sub":"00000000-0000-4000-8000-0000000004%s","role":"authenticated"}', p_user), true);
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

-- -----------------------------------------------------------------------------
-- Massa fictícia
-- -----------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000004a1', 'a4@exemplo.test'),
  ('00000000-0000-4000-8000-0000000004b1', 'b4@exemplo.test'),
  ('00000000-0000-4000-8000-0000000004c1', 'c4@exemplo.test'),
  ('00000000-0000-4000-8000-0000000004d1', 'd4@exemplo.test'),
  ('00000000-0000-4000-8000-0000000004e1', 'e4@exemplo.test');

insert into public.profiles (id, display_name, must_change_password, beta_notice_version_accepted) values
  ('00000000-0000-4000-8000-0000000004a1', 'A', false, '2026.1'),
  ('00000000-0000-4000-8000-0000000004b1', 'B', false, '2026.1'),
  ('00000000-0000-4000-8000-0000000004c1', 'C', false, '2026.1'),
  ('00000000-0000-4000-8000-0000000004d1', 'D', false, '2026.1'),
  ('00000000-0000-4000-8000-0000000004e1', 'E', true, null);

insert into public.groups (id, name, owner_user_id)
  values ('40000000-0000-4000-8000-000000000001', 'Família Fictícia', '00000000-0000-4000-8000-0000000004a1');

insert into public.group_memberships (group_id, user_id, role, status, left_at) values
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004a1', 'owner', 'active', null),
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004b1', 'member', 'active', null),
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004e1', 'member', 'active', null),
  ('40000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004d1', 'member', 'left', now());

-- Eventos de A: privado, do grupo, selecionado (B lê), selecionado (B edita)
insert into public.agenda_events (id, owner_user_id, created_by_user_id, visibility, group_id, title, starts_at) values
  ('4e000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000004a1', 'private', null, 'Privado de A', now() + interval '2 days'),
  ('4e000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000004a1', 'group', '40000000-0000-4000-8000-000000000001', 'Do grupo', now() + interval '3 days'),
  ('4e000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000004a1', 'selected', null, 'B só lê', now() + interval '4 days'),
  ('4e000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000004a1', '00000000-0000-4000-8000-0000000004a1', 'selected', null, 'B edita', now() + interval '5 days');

insert into public.agenda_requirements (event_id, text, required) values
  ('4e000000-0000-4000-8000-000000000001', 'Requisito privado', true),
  ('4e000000-0000-4000-8000-000000000003', 'Veda-rosca', true);

insert into public.agenda_event_shares (event_id, user_id, permission) values
  ('4e000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000004b1', 'read'),
  ('4e000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000004b1', 'edit');

-- -----------------------------------------------------------------------------
-- Visitante
-- -----------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.throws($$select count(*) from public.agenda_events$$, 'anon não lê agenda_events');
select tests.throws($$select count(*) from public.agenda_requirements$$, 'anon não lê agenda_requirements');
select tests.throws($$select public.save_agenda_event(null, '{"title":"x","starts_at":"2026-12-10T10:00:00Z"}', null)$$,
  'anon não executa save_agenda_event');
reset role;

-- -----------------------------------------------------------------------------
-- A (dono)
-- -----------------------------------------------------------------------------
set local role authenticated;
select tests.as_user('a1');
select tests.is((select count(*) from public.agenda_events), 4, 'A vê os próprios 4 eventos');

select tests.ok(public.save_agenda_event(null,
  '{"title":"Manutenção da pia","starts_at":"2026-12-10T13:00:00Z","kind":"complete","reason":"Vazamento"}',
  '[{"text":"Veda-rosca","quantity":"1","unit":"un"},{"text":"Joelho","required":false}]') is not null,
  'A cria evento completo com requisitos via RPC');
select tests.ok(
  (select owner_user_id from public.agenda_events where title = 'Manutenção da pia') = '00000000-0000-4000-8000-0000000004a1',
  'dono vem do JWT');
select tests.is(
  (select count(*) from public.agenda_requirements r join public.agenda_events e on e.id = r.event_id
    where e.title = 'Manutenção da pia'), 2, 'requisitos gravados');

-- Atualizar preservando "atendido" de um requisito e removendo outro
update public.agenda_requirements set fulfilled_at = now() where text = 'Veda-rosca'
  and event_id = (select id from public.agenda_events where title = 'Manutenção da pia');
select public.save_agenda_event(
  (select id from public.agenda_events where title = 'Manutenção da pia'),
  '{"title":"Manutenção da pia (adiada)","starts_at":"2026-12-12T13:00:00Z","kind":"complete"}',
  (select jsonb_build_array(jsonb_build_object('id', id, 'text', 'Veda-rosca 18mm'))
     from public.agenda_requirements where text = 'Veda-rosca'
      and event_id = (select id from public.agenda_events where title = 'Manutenção da pia')));
select tests.is(
  (select count(*) from public.agenda_requirements r join public.agenda_events e on e.id = r.event_id
    where e.title = 'Manutenção da pia (adiada)'), 1, 'requisito fora da lista é removido');
select tests.ok(
  (select fulfilled_at is not null from public.agenda_requirements where text = 'Veda-rosca 18mm'),
  'requisito editado preserva o "atendido"');

select tests.throws(
  $$insert into public.agenda_events (title, starts_at, ends_at) values ('Fim antes do início', now(), now() - interval '1 hour')$$,
  'fim antes do início é recusado');
select tests.throws(
  $$insert into public.agenda_events (title, starts_at, visibility) values ('Grupo sem grupo', now(), 'group')$$,
  'visibilidade de grupo exige grupo');
select tests.throws(
  $$update public.agenda_events set owner_user_id = '00000000-0000-4000-8000-0000000004c1'
     where id = '4e000000-0000-4000-8000-000000000001'$$,
  'dono não pode ser trocado (coluna sem privilégio)');

-- Concessões: só para quem compartilha grupo ativo
select tests.throws(
  $$insert into public.agenda_event_shares (event_id, user_id)
     values ('4e000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004c1')$$,
  'A não compartilha com C (fora do grupo)');
select tests.throws(
  $$insert into public.agenda_event_shares (event_id, user_id)
     values ('4e000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000004d1')$$,
  'A não compartilha com D (ex-membro)');
reset role;

-- -----------------------------------------------------------------------------
-- B (membro do grupo, com concessões)
-- -----------------------------------------------------------------------------
set local role authenticated;
select tests.as_user('b1');
select tests.is((select count(*) from public.agenda_events where id = '4e000000-0000-4000-8000-000000000001'), 0,
  'privado de A não aparece para B, nem com ID conhecido');
select tests.is((select count(*) from public.agenda_requirements where text = 'Requisito privado'), 0,
  'requisito de evento privado não vaza');
select tests.is((select count(*) from public.agenda_events), 3, 'B vê: grupo + duas concessões');
select tests.is((select count(*) from public.agenda_requirements where text = 'Veda-rosca'), 1,
  'B lê requisitos do evento compartilhado');

select tests.is(tests.rows($$update public.agenda_events set title = 'B tentou' where id = '4e000000-0000-4000-8000-000000000002'$$), 0,
  'grupo dá leitura, não edição');
select tests.is(tests.rows($$update public.agenda_events set title = 'B tentou' where id = '4e000000-0000-4000-8000-000000000003'$$), 0,
  'concessão read não permite editar');
select tests.throws(
  $$select public.save_agenda_event('4e000000-0000-4000-8000-000000000003', '{"title":"x","starts_at":"2026-12-10T10:00:00Z"}', null)$$,
  'RPC também respeita a concessão read');
select tests.throws(
  $$insert into public.agenda_requirements (event_id, text) values ('4e000000-0000-4000-8000-000000000003', 'Intruso')$$,
  'concessão read não adiciona requisito');

update public.agenda_events set title = 'Editado por B', status = 'done' where id = '4e000000-0000-4000-8000-000000000004';
select tests.ok((select title from public.agenda_events where id = '4e000000-0000-4000-8000-000000000004') = 'Editado por B',
  'concessão edit permite editar');
select tests.throws(
  $$update public.agenda_events set visibility = 'private' where id = '4e000000-0000-4000-8000-000000000004'$$,
  'editor não-dono não altera o compartilhamento');
select tests.is(tests.rows($$delete from public.agenda_events where id = '4e000000-0000-4000-8000-000000000004'$$), 0,
  'somente o dono exclui');
select tests.is((select count(*) from public.agenda_event_shares), 2, 'B vê só as próprias concessões');
select tests.throws(
  $$insert into public.agenda_event_shares (event_id, user_id)
     values ('4e000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000004b1')$$,
  'B não se autoconcede acesso');

-- B cria evento próprio vinculado ao grupo; A não-dono só lê
select public.save_agenda_event(null, '{"title":"Evento de B","starts_at":"2026-12-11T10:00:00Z"}', null);
select tests.throws(
  $$insert into public.agenda_events (title, starts_at, visibility, group_id)
     values ('Grupo alheio', now(), 'group', '40000000-0000-4000-8000-0000000000ff')$$,
  'não vincula evento a grupo do qual não é membro');
reset role;

-- -----------------------------------------------------------------------------
-- C (fora), D (ex-membro), E (sem primeiro acesso)
-- -----------------------------------------------------------------------------
set local role authenticated;
select tests.as_user('c1');
select tests.is((select count(*) from public.agenda_events), 0, 'C não vê nada de A');
select tests.is(tests.rows($$update public.agenda_events set title = 'C' where id = '4e000000-0000-4000-8000-000000000001'$$), 0,
  'C não altera evento de A');
select tests.is((select count(*) from public.agenda_events where title = 'Evento de B'), 0, 'C não vê evento privado de B');

select tests.as_user('d1');
select tests.is((select count(*) from public.agenda_events), 0, 'ex-membro perde o acesso ao evento do grupo');

select tests.as_user('e1');
select tests.is((select count(*) from public.agenda_events), 0, 'sem primeiro acesso: nem eventos do grupo');
select tests.throws($$select public.save_agenda_event(null, '{"title":"x","starts_at":"2026-12-10T10:00:00Z"}', null)$$,
  'sem primeiro acesso: não cria eventos');
reset role;

-- Remover B do grupo encerra a leitura do evento de grupo imediatamente
update public.group_memberships set status = 'removed', left_at = now()
 where user_id = '00000000-0000-4000-8000-0000000004b1';
set local role authenticated;
select tests.as_user('b1');
select tests.is((select count(*) from public.agenda_events where id = '4e000000-0000-4000-8000-000000000002'), 0,
  'B removido do grupo deixa de ver o evento do grupo');
reset role;

-- Excluir evento remove requisitos e concessões
delete from public.agenda_events where id = '4e000000-0000-4000-8000-000000000003';
select tests.is((select count(*) from public.agenda_requirements where text = 'Veda-rosca'), 0, 'requisitos removidos em cascata');

rollback;
