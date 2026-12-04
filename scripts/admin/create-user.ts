/**
 * Cria a conta de um testador do Beta (sem privilégios de plataforma).
 * Substituído pelo painel do superadmin na Etapa 9.
 *
 * Executar NO SEU TERMINAL:
 *   docker compose exec web npm run admin:create-user -- --email pessoa@exemplo.com --name "Nome"
 *
 * Entregue a senha provisória à pessoa por um canal privado (não por e-mail
 * em texto aberto junto com o login, nem em grupos).
 */
import { confirm, parseCliArgs, printTemporaryPassword, printWarnings, runCli } from './lib/cli.ts';
import { loadOperatorConfig, loadSecretKey } from './lib/config.ts';
import { generateTemporaryPassword } from './lib/password.ts';
import { normalizeDisplayName, normalizeEmail, provisionTester } from './lib/provisioning.ts';
import { SupabaseAdminGateway } from './lib/supabaseGateway.ts';

await runCli(async () => {
  const args = parseCliArgs({
    email: { type: 'string' },
    name: { type: 'string' },
    yes: { type: 'boolean' },
  });
  if (!args.email || !args.name) {
    throw new Error('Uso: --email pessoa@exemplo.com --name "Nome de exibição"');
  }

  const email = normalizeEmail(args.email);
  const displayName = normalizeDisplayName(args.name);
  const config = loadOperatorConfig();
  const secretKey = loadSecretKey();

  console.log('\nNova conta de testador');
  console.log(`  Projeto: ${config.projectRef}`);
  console.log(`  E-mail:  ${email}`);
  console.log(`  Nome:    ${displayName}\n`);
  if (!args.yes && !(await confirm('Confirmar?'))) {
    console.log('Cancelado. Nada foi alterado.');
    return;
  }

  const result = await provisionTester(
    { gateway: new SupabaseAdminGateway(config.supabaseUrl, secretKey), generatePassword: generateTemporaryPassword },
    { email, displayName },
  );
  console.log(`✔ Conta criada. ID: ${result.userId}`);
  printTemporaryPassword(email, result.temporaryPassword);
  printWarnings(result.warnings);
});
