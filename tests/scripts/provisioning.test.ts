// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { generateTemporaryPassword } from '../../scripts/admin/lib/password.ts';
import {
  bootstrapSuperAdmin,
  MAX_BETA_USERS,
  ProvisioningError,
  provisionTester,
} from '../../scripts/admin/lib/provisioning.ts';
import { FakeGateway } from './fakeGateway.ts';

const EMAIL = 'admin@exemplo.test';
let gateway: FakeGateway;
let deps: { gateway: FakeGateway; generatePassword: () => string };

beforeEach(() => {
  gateway = new FakeGateway();
  deps = { gateway, generatePassword: generateTemporaryPassword };
});

describe('bootstrapSuperAdmin', () => {
  it('cria conta, perfil com troca obrigatória, superadmin e auditoria sem segredos', async () => {
    const result = await bootstrapSuperAdmin(deps, { email: ' Admin@Exemplo.TEST ', displayName: 'Admin' });

    expect(result.status).toBe('created');
    if (result.status !== 'created') return;
    expect(gateway.users.size).toBe(1);
    expect(gateway.users.get(result.userId)?.email).toBe(EMAIL);
    expect(gateway.profiles.get(result.userId)?.mustChangePassword).toBe(true);
    expect(gateway.admins.has(result.userId)).toBe(true);
    expect(gateway.audit).toHaveLength(1);
    expect(gateway.audit[0]).toMatchObject({ action: 'platform_admin.bootstrap', targetUserId: result.userId });
    const auditText = JSON.stringify(gateway.audit);
    expect(auditText).not.toContain(result.temporaryPassword);
    expect(auditText).not.toContain(EMAIL);
  });

  it('é idempotente: reexecutar não cria conta nem admin e não altera a senha', async () => {
    const first = await bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' });
    if (first.status !== 'created') throw new Error('esperado created');
    const passwordBefore = gateway.users.get(first.userId)?.password;

    const second = await bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' });

    expect(second).toEqual({ status: 'already_admin', userId: first.userId, warnings: [] });
    expect(second).not.toHaveProperty('temporaryPassword');
    expect(gateway.users.size).toBe(1);
    expect(gateway.admins.size).toBe(1);
    expect(gateway.users.get(first.userId)?.password).toBe(passwordBefore);
  });

  it('recusa criar um segundo superadmin sem flag explícita', async () => {
    await bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' });
    await expect(
      bootstrapSuperAdmin(deps, { email: 'outro@exemplo.test', displayName: 'Outro' }),
    ).rejects.toThrow(/Já existe um superadministrador/);
    expect(gateway.users.size).toBe(1);
  });

  it('não promove nem altera senha de conta existente sem --promote-existing', async () => {
    const id = gateway.seedUser(EMAIL, 'senha-do-usuario');
    await expect(bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' })).rejects.toThrow(
      /--promote-existing/,
    );
    expect(gateway.admins.size).toBe(0);
    expect(gateway.users.get(id)?.password).toBe('senha-do-usuario');
  });

  it('com --promote-existing promove sem alterar a senha', async () => {
    const id = gateway.seedUser(EMAIL, 'senha-do-usuario');
    const result = await bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin', promoteExisting: true });
    expect(result.status).toBe('promoted');
    expect(gateway.admins.has(id)).toBe(true);
    expect(gateway.users.get(id)?.password).toBe('senha-do-usuario');
    expect(gateway.profiles.has(id)).toBe(true);
  });

  it('falha parcial: remove a conta recém-criada (compensação) para permitir nova tentativa', async () => {
    gateway.failOn.addPlatformAdmin = true;
    await expect(bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' })).rejects.toThrow(
      /a conta recém-criada foi removida/,
    );
    expect(gateway.users.size).toBe(0);
    expect(gateway.profiles.size).toBe(0);

    gateway.failOn.addPlatformAdmin = false;
    const retry = await bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' });
    expect(retry.status).toBe('created');
  });

  it('falha parcial sem compensação possível: informa o ID para limpeza manual', async () => {
    gateway.failOn.createProfile = true;
    gateway.failOn.deleteUser = true;
    await expect(bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' })).rejects.toThrow(
      /NÃO foi possível remover a conta criada/,
    );
  });

  it('falha na auditoria não desfaz o admin, mas gera aviso', async () => {
    gateway.failOn.writeAudit = true;
    const result = await bootstrapSuperAdmin(deps, { email: EMAIL, displayName: 'Admin' });
    expect(result.status).toBe('created');
    expect(result.warnings[0]).toMatch(/auditoria/);
  });

  it('rejeita e-mail inválido antes de qualquer chamada', async () => {
    await expect(bootstrapSuperAdmin(deps, { email: 'nao-e-email', displayName: 'X' })).rejects.toBeInstanceOf(
      ProvisioningError,
    );
    expect(gateway.users.size).toBe(0);
  });
});

describe('provisionTester', () => {
  it('cria testador sem privilégio de plataforma e com troca obrigatória', async () => {
    const result = await provisionTester(deps, { email: 'teste@exemplo.test', displayName: 'Testador' });
    expect(gateway.admins.size).toBe(0);
    expect(gateway.profiles.get(result.userId)?.mustChangePassword).toBe(true);
    expect(gateway.audit[0]?.action).toBe('user.create');
  });

  it('não redefine senha de conta existente', async () => {
    gateway.seedUser('teste@exemplo.test', 'original');
    await expect(
      provisionTester(deps, { email: 'teste@exemplo.test', displayName: 'Testador' }),
    ).rejects.toThrow(/não redefine senhas/);
  });

  it(`respeita o limite de ${MAX_BETA_USERS} contas`, async () => {
    for (let i = 0; i < MAX_BETA_USERS; i++) gateway.seedUser(`u${i}@exemplo.test`);
    await expect(
      provisionTester(deps, { email: 'novo@exemplo.test', displayName: 'Novo' }),
    ).rejects.toThrow(/Limite/);
  });
});
