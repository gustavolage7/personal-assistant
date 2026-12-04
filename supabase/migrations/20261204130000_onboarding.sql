-- =============================================================================
-- Etapa 3 · Primeiro acesso: aviso do Beta versionado, troca obrigatória de
-- senha e gate de acesso verificado no SERVIDOR.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Texto v1 do aviso de ambiente experimental (doc 03). Para revisar o
--    texto, publique uma NOVA versão (nova migration): todos precisarão
--    aceitar novamente.
-- -----------------------------------------------------------------------------
insert into public.beta_notice_versions (version, text, published_at)
values (
  '2026.1',
  'Ambiente experimental. Este aplicativo é um Beta fechado para avaliar funcionalidades, navegação e utilidade. '
  || 'Não insira diagnósticos, medicamentos reais, dados bancários, documentos pessoais, senhas, dados de crianças '
  || 'ou outras informações sensíveis. Utilize descrições genéricas ou fictícias (ex.: “Ir ao médico”). '
  || 'Registros podem sofrer alterações, indisponibilidade ou exclusão ao fim dos testes. '
  || 'Notificações aparecem somente dentro do aplicativo, não por e-mail ou celular. '
  || 'Você poderá reencontrar este aviso em Configurações > Sobre o Beta. Para problemas, use Feedback.',
  now()
)
on conflict (version) do nothing;

-- -----------------------------------------------------------------------------
-- 2. Helpers de estado de acesso
-- -----------------------------------------------------------------------------

-- Versão vigente do aviso = a publicada mais recentemente.
create function private.current_beta_notice_version()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select v.version
  from public.beta_notice_versions v
  where v.published_at is not null and v.published_at <= now()
  order by v.published_at desc, v.version desc
  limit 1;
$$;

-- Usuário atual concluiu o primeiro acesso: perfil ativo, senha provisória
-- trocada e aviso vigente aceito. Políticas de dados dos módulos devem exigir
-- este helper, para que uma requisição direta à API não burle o gate.
create function private.is_onboarded()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.status = 'active'
      and p.must_change_password = false
      and p.beta_notice_version_accepted is not distinct from private.current_beta_notice_version()
  );
$$;

revoke all on function private.current_beta_notice_version() from public;
revoke all on function private.is_onboarded() from public;
grant execute on function private.current_beta_notice_version() to authenticated, service_role;
grant execute on function private.is_onboarded() to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 3. Aceite do aviso (RPC exposta: POST /rest/v1/rpc/accept_beta_notice)
--    Só aceita a versão VIGENTE, somente para o próprio usuário ativo.
-- -----------------------------------------------------------------------------
create function public.accept_beta_notice(p_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
begin
  if v_user is null then
    raise exception 'Não autenticado.' using errcode = 'insufficient_privilege';
  end if;

  if not exists (select 1 from public.profiles where id = v_user and status = 'active') then
    raise exception 'Conta indisponível.' using errcode = 'insufficient_privilege';
  end if;

  if p_version is distinct from private.current_beta_notice_version() then
    raise exception 'Versão do aviso inválida ou desatualizada.' using errcode = 'invalid_parameter_value';
  end if;

  insert into public.beta_notice_acceptances (user_id, version)
  values (v_user, p_version)
  on conflict (user_id, version) do nothing;

  update public.profiles
     set beta_notice_version_accepted = p_version
   where id = v_user;
end;
$$;

revoke all on function public.accept_beta_notice(text) from public, anon;
grant execute on function public.accept_beta_notice(text) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Troca efetiva de senha libera must_change_password (servidor, não cliente)
--
--    O Supabase Auth grava a nova senha em auth.users.encrypted_password. Este
--    trigger reage a essa mudança real; o cliente não tem como forjá-la.
--    Contas novas (INSERT) não disparam o trigger: continuam com a troca
--    obrigatória. ATENÇÃO (Etapa 9): ao redefinir senha pelo superadmin,
--    gravar must_change_password = true DEPOIS de atualizar a senha.
-- -----------------------------------------------------------------------------
create function private.handle_password_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.profiles
       set must_change_password = false
     where id = new.id and must_change_password = true;

    if found then
      insert into public.admin_audit_log (actor_user_id, target_user_id, action, result, metadata)
      values (new.id, new.id, 'user.temporary_password_replaced', 'success', '{"source":"auth"}'::jsonb);
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.handle_password_changed() from public;

create trigger on_auth_user_password_changed
  after update of encrypted_password on auth.users
  for each row execute function private.handle_password_changed();

-- -----------------------------------------------------------------------------
-- 5. Timezone do perfil validado no servidor (nome IANA existente)
-- -----------------------------------------------------------------------------
create function private.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'Fuso horário inválido: %', new.timezone using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke all on function private.validate_profile_timezone() from public;

create trigger profiles_validate_timezone
  before insert or update of timezone on public.profiles
  for each row execute function private.validate_profile_timezone();

-- -----------------------------------------------------------------------------
-- 6. Gate no servidor: dados do app só após o primeiro acesso concluído.
--    (perfil e aviso continuam legíveis durante o onboarding)
-- -----------------------------------------------------------------------------
drop policy notifications_select_own on public.notifications;
create policy notifications_select_own
  on public.notifications for select to authenticated
  using (recipient_user_id = (select auth.uid()) and private.is_onboarded());

drop policy feedback_reports_select_own on public.feedback_reports;
create policy feedback_reports_select_own
  on public.feedback_reports for select to authenticated
  using (user_id = (select auth.uid()) and private.is_onboarded());
