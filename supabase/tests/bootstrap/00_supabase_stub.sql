-- =============================================================================
-- SOMENTE PARA TESTES LOCAIS/CI — NUNCA aplicar no Supabase real.
--
-- Emula o mínimo do ambiente Supabase em um Postgres puro para testar as
-- migrations e as políticas RLS: roles da Data API, schema auth, auth.uid()
-- e os privilégios padrão PERMISSIVOS que o Supabase concede ao schema public
-- (assim os testes provam que nossas migrations revogam o que é preciso).
-- =============================================================================

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id         uuid primary key,
  email              text unique,
  encrypted_password text,
  created_at         timestamptz not null default now()
);

-- Igual ao Supabase: lê o "sub" das claims do JWT da requisição.
create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    ),
    ''
  )::uuid;
$$;

grant execute on function auth.uid() to anon, authenticated, service_role;

-- Privilégios padrão do Supabase no schema public (permissivos).
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
