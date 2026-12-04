/**
 * Verificações de segurança do Auth usando APENAS a chave publishable
 * (o mesmo acesso de qualquer visitante). Não precisa da secret key.
 *
 *   docker compose exec web npm run admin:verify
 *
 * 1. Cadastro público desligado na configuração (disable_signup).
 * 2. Tentativa real de cadastro anônimo é recusada pela API.
 * 3. Visitante não lê platform_admins nem profiles.
 *
 * A tentativa de cadastro (2) só é feita se (1) confirmar que está desligado,
 * para nunca criar uma conta de verdade.
 */
import { randomUUID } from 'node:crypto';
import { runCli } from './lib/cli.ts';
import { loadOperatorConfig } from './lib/config.ts';

interface Check {
  name: string;
  ok: boolean;
  detail: string;
}

await runCli(async () => {
  const { supabaseUrl, publishableKey, projectRef } = loadOperatorConfig();
  const headers = { apikey: publishableKey, 'Content-Type': 'application/json' };
  const checks: Check[] = [];

  const settingsResponse = await fetch(`${supabaseUrl}/auth/v1/settings`, { headers });
  const settings = (await settingsResponse.json()) as { disable_signup?: boolean };
  const signupDisabled = settings.disable_signup === true;
  checks.push({
    name: 'Cadastro público desligado (configuração)',
    ok: signupDisabled,
    detail: `disable_signup=${String(settings.disable_signup)}`,
  });

  if (signupDisabled) {
    const response = await fetch(`${supabaseUrl}/auth/v1/signup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: `verificacao-${randomUUID()}@example.test`,
        password: `Nao-Usada-${randomUUID()}`,
      }),
    });
    const body = (await response.json().catch(() => ({}))) as { error_code?: string; code?: string | number };
    const code = body.error_code ?? String(body.code ?? '');
    checks.push({
      name: 'Cadastro anônimo via API é recusado',
      ok: !response.ok,
      detail: `HTTP ${response.status} ${code}`,
    });
  } else {
    checks.push({
      name: 'Cadastro anônimo via API é recusado',
      ok: false,
      detail: 'não testado: desligue o cadastro público primeiro',
    });
  }

  for (const table of ['platform_admins', 'profiles']) {
    const response = await fetch(`${supabaseUrl}/rest/v1/${table}?select=*&limit=1`, { headers });
    const body = (await response.json().catch(() => ({}))) as { code?: string } | unknown[];
    const rows = Array.isArray(body) ? body.length : null;
    checks.push({
      name: `Visitante não lê ${table}`,
      ok: !response.ok || rows === 0,
      detail: rows === null ? `HTTP ${response.status} ${(body as { code?: string }).code ?? ''}` : `${rows} linhas`,
    });
  }

  console.log(`\nVerificação de segurança do Auth — projeto ${projectRef}\n`);
  for (const check of checks) {
    console.log(`  ${check.ok ? '✔' : '✖'} ${check.name}  (${check.detail})`);
  }
  const failed = checks.filter((c) => !c.ok).length;
  console.log(failed ? `\n${failed} verificação(ões) falharam.\n` : '\nTodas as verificações passaram.\n');
  if (failed) process.exitCode = 1;
});
