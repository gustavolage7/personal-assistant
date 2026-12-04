import type { AdminGateway } from './gateway.ts';

/**
 * Regras de provisionamento de contas (doc 02).
 *
 *  - Sem cadastro público: contas só são criadas por este procedimento.
 *  - Conta nova: e-mail confirmado (sem envio de e-mail), senha provisória
 *    forte exibida UMA vez, perfil com must_change_password = true.
 *  - Idempotente: reexecutar não duplica conta, perfil nem superadmin, e NUNCA
 *    redefine senha ou concede privilégio de conta existente sem flag explícita.
 *  - Falha parcial (Auth criou a conta, banco falhou): compensação removendo a
 *    conta recém-criada, para que a reexecução comece do zero.
 */

export class ProvisioningError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProvisioningError';
  }
}

export const MAX_BETA_USERS = 20;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string): string {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new ProvisioningError(`E-mail inválido: "${raw}".`);
  }
  return email;
}

export function normalizeDisplayName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1 || name.length > 80) {
    throw new ProvisioningError('O nome de exibição deve ter entre 1 e 80 caracteres.');
  }
  return name;
}

interface Deps {
  gateway: AdminGateway;
  generatePassword: () => string;
}

/** Cria conta + perfil; desfaz a conta se a gravação no banco falhar. */
async function createAccount(
  { gateway, generatePassword }: Deps,
  email: string,
  displayName: string,
  afterProfile?: (userId: string) => Promise<void>,
): Promise<{ userId: string; temporaryPassword: string }> {
  const temporaryPassword = generatePassword();
  const user = await gateway.createUser({ email, password: temporaryPassword, displayName });

  try {
    await gateway.createProfile({ userId: user.id, displayName });
    await afterProfile?.(user.id);
  } catch (error) {
    try {
      await gateway.deleteUser(user.id);
    } catch {
      throw new ProvisioningError(
        `Falha ao concluir o provisionamento e NÃO foi possível remover a conta criada (${user.id}). ` +
          'Remova-a manualmente em Authentication › Users antes de tentar de novo. ' +
          `Causa: ${describe(error)}`,
      );
    }
    throw new ProvisioningError(
      `Falha ao concluir o provisionamento; a conta recém-criada foi removida (nada ficou pela metade). ` +
        `Causa: ${describe(error)}`,
    );
  }

  return { userId: user.id, temporaryPassword };
}

async function auditSafely(gateway: AdminGateway, warnings: string[], entry: Parameters<AdminGateway['writeAudit']>[0]) {
  try {
    await gateway.writeAudit(entry);
  } catch (error) {
    warnings.push(`Não foi possível registrar a auditoria: ${describe(error)}`);
  }
}

// -----------------------------------------------------------------------------
// Superadministrador inicial
// -----------------------------------------------------------------------------

export interface BootstrapInput {
  email: string;
  displayName: string;
  /** Conceder superadmin a uma conta que JÁ existe (não altera a senha). */
  promoteExisting?: boolean;
  /** Permitir um superadmin adicional quando já existe algum. */
  allowAdditionalAdmin?: boolean;
}

export type BootstrapResult =
  | { status: 'created'; userId: string; temporaryPassword: string; warnings: string[] }
  | { status: 'promoted'; userId: string; warnings: string[] }
  | { status: 'already_admin'; userId: string; warnings: string[] };

export async function bootstrapSuperAdmin(deps: Deps, input: BootstrapInput): Promise<BootstrapResult> {
  const { gateway } = deps;
  const email = normalizeEmail(input.email);
  const displayName = normalizeDisplayName(input.displayName);
  const warnings: string[] = [];

  const [adminIds, existing] = await Promise.all([
    gateway.listPlatformAdminIds(),
    gateway.findUserByEmail(email),
  ]);

  // Reexecução: já é superadmin → nada a fazer (não mexe em senha).
  if (existing && adminIds.includes(existing.id)) {
    if (!(await gateway.getProfile(existing.id))) {
      await gateway.createProfile({ userId: existing.id, displayName });
      warnings.push('O perfil não existia e foi criado (troca de senha obrigatória no próximo login).');
    }
    return { status: 'already_admin', userId: existing.id, warnings };
  }

  if (adminIds.length > 0 && !input.allowAdditionalAdmin) {
    throw new ProvisioningError(
      'Já existe um superadministrador. O bootstrap cria apenas o PRIMEIRO. ' +
        'Para adicionar outro conscientemente, use --allow-additional-admin.',
    );
  }

  if (existing) {
    if (!input.promoteExisting) {
      throw new ProvisioningError(
        'Já existe uma conta com este e-mail. Por segurança, o script não redefine a senha nem ' +
          'concede privilégios automaticamente. Para torná-la superadmin sem alterar a senha, use --promote-existing.',
      );
    }
    if (!(await gateway.getProfile(existing.id))) {
      await gateway.createProfile({ userId: existing.id, displayName });
    }
    await gateway.addPlatformAdmin(existing.id, 'promovido via bootstrap (conta existente)');
    await auditSafely(gateway, warnings, {
      action: 'platform_admin.grant',
      result: 'success',
      targetUserId: existing.id,
      metadata: { source: 'cli', script: 'bootstrap-admin', existing_account: true },
    });
    return { status: 'promoted', userId: existing.id, warnings };
  }

  const { userId, temporaryPassword } = await createAccount(deps, email, displayName, (id) =>
    gateway.addPlatformAdmin(id, 'superadmin inicial (bootstrap)'),
  );
  await auditSafely(gateway, warnings, {
    action: 'platform_admin.bootstrap',
    result: 'success',
    targetUserId: userId,
    metadata: { source: 'cli', script: 'bootstrap-admin' },
  });
  return { status: 'created', userId, temporaryPassword, warnings };
}

// -----------------------------------------------------------------------------
// Contas de testadores (sem privilégio de plataforma)
// -----------------------------------------------------------------------------

export interface CreateUserInput {
  email: string;
  displayName: string;
}

export interface CreateUserResult {
  userId: string;
  temporaryPassword: string;
  warnings: string[];
}

export async function provisionTester(deps: Deps, input: CreateUserInput): Promise<CreateUserResult> {
  const { gateway } = deps;
  const email = normalizeEmail(input.email);
  const displayName = normalizeDisplayName(input.displayName);
  const warnings: string[] = [];

  if (await gateway.findUserByEmail(email)) {
    throw new ProvisioningError(
      'Já existe uma conta com este e-mail. Este script não redefine senhas ' +
        '(redefinição será feita pelo painel do superadmin, Etapa 9).',
    );
  }
  if ((await gateway.countUsers()) >= MAX_BETA_USERS) {
    throw new ProvisioningError(
      `Limite de ${MAX_BETA_USERS} contas do Beta atingido (proteção contra criação acidental em massa).`,
    );
  }

  const { userId, temporaryPassword } = await createAccount(deps, email, displayName);
  await auditSafely(gateway, warnings, {
    action: 'user.create',
    result: 'success',
    targetUserId: userId,
    metadata: { source: 'cli', script: 'create-user' },
  });
  return { userId, temporaryPassword, warnings };
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
