-- =============================================================================
-- Testes de RLS da fundação (Etapa 1). Dados 100% fictícios.
--
-- Personagens:
--   A = dono do grupo G e responsável pelo perfil gerenciado MP
--   B = membro comum ativo de G
--   C = fora do grupo; é SUPERADMIN da plataforma (não deve ganhar acesso a dados)
--   D = ex-membro de G (saiu)
--
-- Tudo roda em uma transação desfeita ao final (ROLLBACK).
-- =============================================================================
\set ON_ERROR_STOP 1

begin;

-- -----------------------------------------------------------------------------
-- Mini framework de asserções
-- -----------------------------------------------------------------------------
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.ok(p_condition boolean, p_description text) returns void
language plpgsql as $$
begin
  if p_condition is distinct from true then
    raise exception 'FALHOU: %', p_description;
  end if;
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

-- A instrução DEVE falhar (ex.: permission denied).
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
  if not v_failed then
    raise exception 'FALHOU: % (a instrução deveria ter sido negada)', p_description;
  end if;
  raise notice 'ok - % [%]', p_description, v_message;
end;
$$;

-- Quantidade de linhas afetadas por um UPDATE/DELETE.
create function tests.affected(p_sql text) returns bigint
language plpgsql as $$
declare
  v_count bigint;
begin
  execute p_sql;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Estrutura: RLS ligado em tudo, nada concedido a anon
-- -----------------------------------------------------------------------------
select tests.is(
  (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity),
  0, 'todas as tabelas do schema public têm RLS habilitado');

select tests.is(
  (select count(*) from information_schema.role_table_grants
    where grantee = 'anon' and table_schema = 'public'),
  0, 'anon não possui nenhum privilégio em tabelas do public');

select tests.is(
  (select count(*) from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public'
      and privilege_type in ('INSERT', 'DELETE', 'TRUNCATE')
      -- Tabelas de módulos liberadas explicitamente (cada uma com testes próprios).
      and table_name not in ('agenda_events', 'agenda_requirements', 'agenda_event_shares',
                             'agenda_reminder_preferences')),
  0, 'authenticated só insere/exclui nas tabelas de módulo autorizadas');
select tests.is(
  (select count(*) from information_schema.role_table_grants
    where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'TRUNCATE'),
  0, 'authenticated nunca pode TRUNCATE');

select tests.is(
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.prosecdef
      and not coalesce(array_to_string(p.proconfig, ',') like '%search_path=%', false)),
  0, 'toda função SECURITY DEFINER do schema private fixa o search_path');

-- -----------------------------------------------------------------------------
-- Massa de dados fictícia (como postgres/service)
-- -----------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'a@exemplo.test'),
  ('00000000-0000-4000-8000-00000000000b', 'b@exemplo.test'),
  ('00000000-0000-4000-8000-00000000000c', 'c@exemplo.test'),
  ('00000000-0000-4000-8000-00000000000d', 'd@exemplo.test');

-- Perfis que já concluíram o primeiro acesso (aviso vigente aceito, senha trocada).
insert into public.profiles (id, display_name, must_change_password, beta_notice_version_accepted) values
  ('00000000-0000-4000-8000-00000000000a', 'Pessoa A', false, '2026.1'),
  ('00000000-0000-4000-8000-00000000000b', 'Pessoa B', false, '2026.1'),
  ('00000000-0000-4000-8000-00000000000c', 'Pessoa C', false, '2026.1'),
  ('00000000-0000-4000-8000-00000000000d', 'Pessoa D', false, '2026.1');

insert into public.platform_admins (user_id, note)
  values ('00000000-0000-4000-8000-00000000000c', 'superadmin fictício');

insert into public.groups (id, name, owner_user_id)
  values ('10000000-0000-4000-8000-000000000001', 'Família Exemplo', '00000000-0000-4000-8000-00000000000a');

insert into public.group_memberships (group_id, user_id, role, status, left_at) values
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'owner', 'active', null),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000b', 'member', 'active', null),
  ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000d', 'member', 'left', now());

insert into public.group_invitations (group_id, invitee_user_id, invited_by_user_id, expires_at)
  values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000c',
          '00000000-0000-4000-8000-00000000000a', now() + interval '7 days');

insert into public.managed_profiles (id, group_id, display_name, created_by_user_id)
  values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001',
          'Dependente Fictício', '00000000-0000-4000-8000-00000000000a');

insert into public.managed_profile_guardians (managed_profile_id, user_id, permission)
  values ('20000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000a', 'manage');

-- '2026.1' (vigente) é publicado pela migration da Etapa 3.
insert into public.beta_notice_versions (version, text, published_at) values
  ('teste-antigo', 'Aviso fictício antigo.', now() - interval '30 days'),
  ('teste-rascunho', 'Aviso fictício não publicado.', null);

insert into public.beta_notice_acceptances (user_id, version)
  values ('00000000-0000-4000-8000-00000000000a', '2026.1');

insert into public.notifications (recipient_user_id, category, title, dedupe_key) values
  ('00000000-0000-4000-8000-00000000000a', 'system', 'Aviso para A', 'teste:a:1'),
  ('00000000-0000-4000-8000-00000000000b', 'system', 'Aviso para B', 'teste:b:1');

insert into public.feedback_reports (user_id, category, module, description)
  values ('00000000-0000-4000-8000-00000000000b', 'bug', 'general', 'Relato fictício de B');

insert into public.admin_audit_log (actor_user_id, target_user_id, action, result)
  values ('00000000-0000-4000-8000-00000000000c', '00000000-0000-4000-8000-00000000000b',
          'user.create', 'success');

-- Deduplicação de notificações por destinatário.
select tests.throws(
  $$insert into public.notifications (recipient_user_id, category, title, dedupe_key)
    values ('00000000-0000-4000-8000-00000000000a', 'system', 'Duplicada', 'teste:a:1')$$,
  'notificação com mesma dedupe_key para o mesmo destinatário é rejeitada');

-- Uma única membership ativa por pessoa/grupo.
select tests.throws(
  $$insert into public.group_memberships (group_id, user_id)
    values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000b')$$,
  'não é possível ter duas memberships ativas da mesma pessoa no mesmo grupo');

-- -----------------------------------------------------------------------------
-- VISITANTE (anon): nada acessível
-- -----------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', '', true);

select tests.throws('select * from public.profiles', 'anon não lê profiles');
select tests.throws('select * from public.groups', 'anon não lê groups');
select tests.throws('select * from public.beta_notice_versions', 'anon não lê avisos do Beta');
select tests.throws('select * from public.notifications', 'anon não lê notificações');
select tests.throws('select private.is_platform_admin()', 'anon não executa helpers do schema private');
select tests.throws(
  $$insert into public.platform_admins (user_id) values ('00000000-0000-4000-8000-00000000000b')$$,
  'anon não se promove a superadmin');

reset role;

-- -----------------------------------------------------------------------------
-- USUÁRIO A (dono do grupo, responsável do perfil gerenciado)
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

select tests.is((select count(*) from public.profiles), 1, 'A vê somente o próprio perfil');
select tests.is(
  tests.affected($$update public.profiles set display_name = 'Pessoa A (editado)'
                   where id = '00000000-0000-4000-8000-00000000000a'$$),
  1, 'A altera o próprio display_name');
select tests.is(
  tests.affected($$update public.profiles set display_name = 'Invadido'
                   where id = '00000000-0000-4000-8000-00000000000b'$$),
  0, 'A NÃO altera o perfil de B (0 linhas)');
select tests.throws(
  $$update public.profiles set must_change_password = false
    where id = '00000000-0000-4000-8000-00000000000a'$$,
  'A não altera a própria flag must_change_password');
select tests.throws(
  $$update public.profiles set status = 'active' where id = '00000000-0000-4000-8000-00000000000a'$$,
  'A não altera o próprio status');
select tests.throws(
  $$update public.profiles set beta_notice_version_accepted = 'teste-antigo'
    where id = '00000000-0000-4000-8000-00000000000a'$$,
  'A não marca aceite do aviso por update direto');
select tests.throws(
  $$insert into public.profiles (id, display_name) values (gen_random_uuid(), 'Falso')$$,
  'A não cria perfis');

select tests.is((select count(*) from public.platform_admins), 0, 'A (não admin) não vê superadmins');
select tests.throws(
  $$insert into public.platform_admins (user_id) values ('00000000-0000-4000-8000-00000000000a')$$,
  'A não se promove a superadmin');
select tests.ok(not private.is_platform_admin(), 'is_platform_admin() = false para A');

select tests.is((select count(*) from public.groups), 1, 'A vê o grupo do qual é membro');
select tests.is((select count(*) from public.group_memberships), 3, 'A vê as memberships do grupo (inclusive histórico)');
select tests.is((select count(*) from public.group_invitations), 1, 'A (admin do grupo) vê os convites do grupo');
select tests.is((select count(*) from public.managed_profiles), 1, 'A (responsável) vê o perfil gerenciado');
select tests.ok(private.is_active_guardian('20000000-0000-4000-8000-000000000001', 'manage'),
  'A é responsável com permissão manage');
select tests.throws(
  $$insert into public.groups (name, owner_user_id) values ('Outro', '00000000-0000-4000-8000-00000000000a')$$,
  'A não cria grupo por insert direto (Etapa 8 será server-side)');
select tests.throws(
  $$update public.group_memberships set role = 'owner'
    where user_id = '00000000-0000-4000-8000-00000000000b'$$,
  'A não altera papéis por update direto');

select tests.is((select count(*) from public.beta_notice_versions), 2, 'A vê somente avisos publicados (rascunho oculto)');
select tests.is((select count(*) from public.beta_notice_acceptances), 1, 'A vê o próprio aceite');
select tests.throws(
  $$insert into public.beta_notice_acceptances (user_id, version)
    values ('00000000-0000-4000-8000-00000000000a', 'teste-antigo')$$,
  'A não grava aceite por insert direto');

select tests.is((select count(*) from public.notifications), 1, 'A vê somente as próprias notificações');
select tests.throws(
  $$insert into public.notifications (recipient_user_id, category, title)
    values ('00000000-0000-4000-8000-00000000000b', 'system', 'Spam')$$,
  'A não cria notificações para B');
select tests.is((select count(*) from public.feedback_reports), 0, 'A não vê feedback de B');
select tests.throws('select * from public.admin_audit_log', 'A não lê a auditoria administrativa');

select tests.ok(
  private.can_read_shared_record('00000000-0000-4000-8000-00000000000a', 'private', null),
  'canRead: proprietário lê o próprio registro privado');

reset role;

-- -----------------------------------------------------------------------------
-- USUÁRIO B (membro comum)
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

select tests.is((select count(*) from public.profiles), 1, 'B vê somente o próprio perfil');
select tests.is((select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000a'),
  0, 'B não lê o perfil de A, mesmo conhecendo o ID');
select tests.is((select count(*) from public.groups), 1, 'B vê o grupo');
select tests.is((select count(*) from public.managed_profiles), 0, 'B (sem guarda) não vê o perfil gerenciado');
select tests.is((select count(*) from public.managed_profile_guardians), 0, 'B não vê responsáveis');
select tests.is((select count(*) from public.group_invitations), 0, 'B (membro comum) não vê convites do grupo');
select tests.is((select count(*) from public.notifications), 1, 'B vê somente a própria notificação');
select tests.is((select count(*) from public.feedback_reports), 1, 'B vê o próprio feedback');
select tests.throws(
  $$update public.notifications set title = 'alterado'$$,
  'B não altera o conteúdo de notificações (só read_at, Etapa 4B)');

select tests.ok(
  not private.can_read_shared_record('00000000-0000-4000-8000-00000000000a', 'private',
                                     '10000000-0000-4000-8000-000000000001'),
  'canRead: registro PRIVADO de A não é visível a B, mesmo no mesmo grupo');
select tests.ok(
  private.can_read_shared_record('00000000-0000-4000-8000-00000000000a', 'group',
                                 '10000000-0000-4000-8000-000000000001'),
  'canRead: registro de A compartilhado com o grupo é visível a B (membro ativo)');

reset role;

-- -----------------------------------------------------------------------------
-- USUÁRIO C (fora do grupo, SUPERADMIN da plataforma)
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);

select tests.ok(private.is_platform_admin(), 'is_platform_admin() = true para C');
select tests.is((select count(*) from public.platform_admins), 1, 'C vê apenas a própria linha de superadmin');
select tests.is((select count(*) from public.groups), 0, 'C (fora do grupo) não vê o grupo');
select tests.is((select count(*) from public.group_memberships), 0, 'C não vê memberships do grupo');
select tests.is((select count(*) from public.managed_profiles), 0, 'C não vê perfis gerenciados');
select tests.is((select count(*) from public.group_invitations), 1, 'C vê o convite destinado a ele');
select tests.is((select count(*) from public.notifications), 0, 'superadmin NÃO lê notificações de terceiros');
select tests.is((select count(*) from public.feedback_reports), 0, 'feedback de terceiros só via painel server-side (Etapa 9)');
select tests.is((select count(*) from public.profiles), 1, 'superadmin NÃO lê perfis de terceiros via API');
select tests.throws('select * from public.admin_audit_log', 'auditoria não é lida via API pelo superadmin');
select tests.throws(
  $$delete from public.platform_admins where user_id = '00000000-0000-4000-8000-00000000000c'$$,
  'superadmin não altera platform_admins via API');
select tests.ok(
  not private.can_read_shared_record('00000000-0000-4000-8000-00000000000a', 'group',
                                     '10000000-0000-4000-8000-000000000001'),
  'canRead: registro de grupo não é visível a quem não é membro (C)');

reset role;

-- -----------------------------------------------------------------------------
-- USUÁRIO D (ex-membro)
-- -----------------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);

select tests.is((select count(*) from public.groups), 0, 'ex-membro D não vê mais o grupo');
select tests.is((select count(*) from public.group_memberships), 1, 'D vê somente a própria membership histórica');
select tests.ok(
  not private.can_read_shared_record('00000000-0000-4000-8000-00000000000a', 'group',
                                     '10000000-0000-4000-8000-000000000001'),
  'canRead: ex-membro não lê registros compartilhados com o grupo');

reset role;

-- -----------------------------------------------------------------------------
-- REVOGAÇÃO: B é removido do grupo e perde acesso imediatamente
-- -----------------------------------------------------------------------------
update public.group_memberships
   set status = 'removed', left_at = now()
 where user_id = '00000000-0000-4000-8000-00000000000b' and status = 'active';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);

select tests.is((select count(*) from public.groups), 0, 'após remoção, B não vê o grupo');
select tests.ok(
  not private.can_read_shared_record('00000000-0000-4000-8000-00000000000a', 'group',
                                     '10000000-0000-4000-8000-000000000001'),
  'após remoção, B não lê registros compartilhados com o grupo');
select tests.is((select count(*) from public.notifications), 1, 'B mantém acesso às próprias notificações');

reset role;

-- -----------------------------------------------------------------------------
-- Guardião perde acesso quando sai do grupo
-- -----------------------------------------------------------------------------
update public.group_memberships
   set status = 'left', left_at = now()
 where user_id = '00000000-0000-4000-8000-00000000000a' and status = 'active';

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select tests.is((select count(*) from public.managed_profiles), 0,
  'responsável que saiu do grupo deixa de ver o perfil gerenciado');
select tests.is((select count(*) from public.profiles), 1, 'A mantém acesso ao próprio perfil após sair do grupo');
reset role;

-- -----------------------------------------------------------------------------
-- Proteções no servidor (mesmo com privilégios elevados)
-- -----------------------------------------------------------------------------
select tests.throws(
  $$delete from public.platform_admins where user_id = '00000000-0000-4000-8000-00000000000c'$$,
  'não é possível remover o último superadmin');
select tests.throws(
  $$update public.admin_audit_log set result = 'failure'$$,
  'auditoria é append-only (update bloqueado)');
select tests.throws(
  $$delete from public.admin_audit_log$$,
  'auditoria é append-only (delete bloqueado)');

rollback;
