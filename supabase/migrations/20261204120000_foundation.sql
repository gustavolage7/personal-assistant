-- =============================================================================
-- Etapa 1 · Fundação: schema privado, deny-by-default e utilitários.
--
-- Reversão (somente em ambiente de testes): ver supabase/README.md.
-- =============================================================================

-- Schema para funções auxiliares de autorização. NÃO é exposto pela Data API
-- (o Supabase expõe apenas os schemas configurados, por padrão "public").
create schema if not exists private;
revoke all on schema private from public;
-- As políticas RLS executam com o papel do usuário e precisam chamar os
-- helpers; somente "authenticated" recebe USAGE (visitantes não).
grant usage on schema private to authenticated, service_role;

-- Deny-by-default: tabelas e funções criadas futuramente em "public" (por esta
-- role) NÃO recebem privilégios automáticos para anon/authenticated. Cada
-- migration concede explicitamente o mínimo necessário.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Tipos de compartilhamento por registro (docs 00 e 08), reutilizados pelos
-- módulos a partir da Etapa 4.
create type public.record_visibility as enum ('private', 'group', 'selected');
create type public.share_permission as enum ('read', 'edit');

-- Mantém updated_at coerente sem depender do cliente.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public;
