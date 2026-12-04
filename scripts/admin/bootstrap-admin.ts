/**
 * Etapa 2 — Cria o superadministrador inicial do Beta.
 *
 * Executar NO SEU TERMINAL (a senha provisória aparece só na sua tela):
 *   docker compose exec web npm run admin:bootstrap -- --email voce@exemplo.com --name "Seu Nome"
 *
 * Opções:
 *   --email <e-mail>            obrigatório
 *   --name <nome>               nome de exibição (padrão: "Administrador")
 *   --promote-existing          conta já existe: torna superadmin SEM alterar a senha
 *   --allow-additional-admin    permite um superadmin além do(s) existente(s)
 *   --yes                       não pedir confirmação
 */
import { confirm, parseCliArgs, printTemporaryPassword, printWarnings, runCli } from './lib/cli.ts';
import { loadOperatorConfig, loadSecretKey } from './lib/config.ts';
import { generateTemporaryPassword } from './lib/password.ts';
import { bootstrapSuperAdmin, normalizeEmail } from './lib/provisioning.ts';
import { SupabaseAdminGateway } from './lib/supabaseGateway.ts';

await runCli(async () => {
  const args = parseCliArgs({
    email: { type: 'string' },
    name: { type: 'string' },
    'promote-existing': { type: 'boolean' },
    'allow-additional-admin': { type: 'boolean' },
    yes: { type: 'boolean' },
  });
  if (!args.email) throw new Error('Informe o e-mail: --email voce@exemplo.com');

  const email = normalizeEmail(args.email);
  const displayName = args.name ?? 'Administrador';
  const config = loadOperatorConfig();
  const secretKey = loadSecretKey();

  console.log('\nBootstrap do superadministrador');
  console.log(`  Projeto: ${config.projectRef}`);
  console.log(`  E-mail:  ${email}`);
  console.log(`  Nome:    ${displayName}\n`);
  if (!args.yes && !(await confirm('Confirmar?'))) {
    console.log('Cancelado. Nada foi alterado.');
    return;
  }

  const result = await bootstrapSuperAdmin(
    { gateway: new SupabaseAdminGateway(config.supabaseUrl, secretKey), generatePassword: generateTemporaryPassword },
    {
      email,
      displayName,
      promoteExisting: args['promote-existing'],
      allowAdditionalAdmin: args['allow-additional-admin'],
    },
  );

  switch (result.status) {
    case 'created':
      console.log(`✔ Superadministrador criado. ID: ${result.userId}`);
      printTemporaryPassword(email, result.temporaryPassword);
      break;
    case 'promoted':
      console.log(`✔ Conta existente promovida a superadministrador (senha NÃO alterada). ID: ${result.userId}`);
      break;
    case 'already_admin':
      console.log(`✔ Nada a fazer: esta conta já é superadministradora. ID: ${result.userId}`);
      break;
  }
  printWarnings(result.warnings);
});
