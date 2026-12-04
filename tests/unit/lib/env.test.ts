import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from '@/lib/env';

function fakeJwt(payload: object): string {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.assinatura`;
}

describe('parsePublicEnv', () => {
  it('aceita URL e chave publishable válidas e remove barra final da URL', () => {
    const result = parsePublicEnv({
      VITE_SUPABASE_URL: 'https://abc.supabase.co/',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_exemplo',
    });
    expect(result).toEqual({
      ok: true,
      env: { supabaseUrl: 'https://abc.supabase.co', supabasePublishableKey: 'sb_publishable_exemplo' },
    });
  });

  it('aceita a anon key legada (JWT com role anon)', () => {
    const result = parsePublicEnv({
      VITE_SUPABASE_URL: 'https://abc.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: fakeJwt({ role: 'anon' }),
    });
    expect(result.ok).toBe(true);
  });

  it('rejeita variáveis ausentes', () => {
    const result = parsePublicEnv({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues).toHaveLength(2);
  });

  it('rejeita URL inválida', () => {
    const result = parsePublicEnv({
      VITE_SUPABASE_URL: 'nao-e-url',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_exemplo',
    });
    expect(result.ok).toBe(false);
  });

  it('rejeita chave secreta (sb_secret_)', () => {
    const result = parsePublicEnv({
      VITE_SUPABASE_URL: 'https://abc.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_nunca_no_frontend',
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]).toMatch(/SECRETA/);
  });

  it('rejeita a chave service_role (JWT legado)', () => {
    const result = parsePublicEnv({
      VITE_SUPABASE_URL: 'https://abc.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: fakeJwt({ role: 'service_role' }),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues[0]).toMatch(/service_role/);
  });
});
