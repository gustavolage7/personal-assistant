-- =============================================================================
-- Testes da Etapa 3: aceite do aviso, troca obrigatória de senha e gate de
-- primeiro acesso verificado no servidor. Dados 100% fictícios.
--   E = conta recém-provisionada (senha provisória, aviso não aceito)
--   F = outra conta, para testes de isolamento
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

-- -----------------------------------------------------------------------------
-- Massa fictícia
-- -----------------------------------------------------------------------------
insert into auth.users (id, email, encrypted_password) values
  ('00000000-0000-4000-8000-0000000000e1', 'e@exemplo.test', 'hash-provisorio-e'),
  ('00000000-0000-4000-8000-0000000000f1', 'f@exemplo.test', 'hash-provisorio-f');

insert into public.profiles (id, display_name) values
  ('00000000-0000-4000-8000-0000000000e1', 'Pessoa E'),
  ('00000000-0000-4000-8000-0000000000f1', 'Pessoa F');

insert into public.notifications (recipient_user_id, category, title)
  values ('00000000-0000-4000-8000-0000000000e1', 'system', 'Aviso para E');

select tests.ok(private.current_beta_notice_version() = '2026.1', 'aviso vigente publicado pela migration é 2026.1');
select tests.ok(
  (select must_change_password from public.profiles where id = '00000000-0000-4000-8000-0000000000e1'),
  'conta nova nasce com troca de senha obrigatória');

-- -----------------------------------------------------------------------------
-- Visitante
-- -----------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);
select tests.throws($$select public.accept_beta_notice('2026.1')$$, 'anon não executa accept_beta_notice');
reset role;

-- -----------------------------------------------------------------------------
-- E antes do primeiro acesso: gate bloqueia dados mesmo por requisição direta
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);

select tests.ok(not private.is_onboarded(), 'E ainda não concluiu o primeiro acesso');
select tests.is((select count(*) from public.notifications), 0,
  'antes do primeiro acesso, nem as próprias notificações são acessíveis via API');
select tests.is((select count(*) from public.profiles), 1, 'durante o onboarding E lê o próprio perfil');
select tests.is((select count(*) from public.beta_notice_versions where version = '2026.1'), 1,
  'durante o onboarding E lê o aviso vigente');

select tests.throws(
  $$update public.profiles set must_change_password = false where id = '00000000-0000-4000-8000-0000000000e1'$$,
  'E não remove a própria trava de senha provisória');
select tests.throws($$select public.accept_beta_notice('teste-inexistente')$$, 'aceitar versão inexistente é recusado');

select public.accept_beta_notice('2026.1');
select public.accept_beta_notice('2026.1');
select tests.is((select count(*) from public.beta_notice_acceptances), 1, 'aceite registrado uma única vez (idempotente)');
select tests.ok(
  (select beta_notice_version_accepted from public.profiles) = '2026.1',
  'perfil marca a versão aceita');
select tests.ok(not private.is_onboarded(), 'aceitar o aviso NÃO basta: falta trocar a senha');

reset role;

-- F não é afetado pelo aceite de E
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000f1","role":"authenticated"}', true);
select tests.is((select count(*) from public.beta_notice_acceptances), 0, 'F não vê o aceite de E');
select tests.ok(
  (select beta_notice_version_accepted from public.profiles where id = '00000000-0000-4000-8000-0000000000f1') is null,
  'aceite de E não altera o perfil de F');
reset role;

-- -----------------------------------------------------------------------------
-- Troca efetiva de senha (feita pelo Supabase Auth) libera a trava
-- -----------------------------------------------------------------------------
update auth.users set email = 'e2@exemplo.test' where id = '00000000-0000-4000-8000-0000000000e1';
select tests.ok(
  (select must_change_password from public.profiles where id = '00000000-0000-4000-8000-0000000000e1'),
  'alterar outro campo do Auth não libera a trava');

update auth.users set encrypted_password = 'hash-novo-e' where id = '00000000-0000-4000-8000-0000000000e1';
select tests.ok(
  not (select must_change_password from public.profiles where id = '00000000-0000-4000-8000-0000000000e1'),
  'troca efetiva da senha libera a trava (no servidor)');
select tests.is(
  (select count(*) from public.admin_audit_log
    where action = 'user.temporary_password_replaced' and target_user_id = '00000000-0000-4000-8000-0000000000e1'),
  1, 'troca da senha provisória fica auditada');
select tests.is(
  (select count(*) from public.admin_audit_log where metadata::text ilike '%hash%'),
  0, 'auditoria não contém dados de senha');
select tests.ok(
  (select must_change_password from public.profiles where id = '00000000-0000-4000-8000-0000000000f1'),
  'trava de F permanece');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select tests.ok(private.is_onboarded(), 'E concluiu o primeiro acesso');
select tests.is((select count(*) from public.notifications), 1, 'após o primeiro acesso, E lê as próprias notificações');

-- Configurações básicas: timezone validado no servidor
select tests.throws(
  $$update public.profiles set timezone = 'Fuso/Inventado' where id = '00000000-0000-4000-8000-0000000000e1'$$,
  'timezone inexistente é recusado');
update public.profiles set timezone = 'America/Manaus', display_name = 'Pessoa E2'
 where id = '00000000-0000-4000-8000-0000000000e1';
select tests.ok((select timezone from public.profiles) = 'America/Manaus', 'E altera timezone válido');
reset role;

-- -----------------------------------------------------------------------------
-- Novo aviso publicado exige novo aceite
-- -----------------------------------------------------------------------------
insert into public.beta_notice_versions (version, text, published_at)
  values ('2026.2', 'Aviso fictício revisado.', now() + interval '1 second');
-- publicado "agora" para a sessão: ajusta para o passado imediato
update public.beta_notice_versions set published_at = now() where version = '2026.2';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select tests.ok(not private.is_onboarded(), 'aviso revisado exige novo aceite');
select tests.throws($$select public.accept_beta_notice('2026.1')$$, 'não é possível aceitar a versão antiga');
select public.accept_beta_notice('2026.2');
select tests.ok(private.is_onboarded(), 'após aceitar a versão nova, acesso liberado novamente');
reset role;

-- -----------------------------------------------------------------------------
-- Conta bloqueada
-- -----------------------------------------------------------------------------
update public.profiles set status = 'blocked' where id = '00000000-0000-4000-8000-0000000000e1';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000e1","role":"authenticated"}', true);
select tests.ok(not private.is_onboarded(), 'conta bloqueada perde o acesso');
select tests.is((select count(*) from public.notifications), 0, 'conta bloqueada não lê dados via API');
select tests.throws($$select public.accept_beta_notice('2026.2')$$, 'conta bloqueada não aceita avisos');
reset role;

rollback;
