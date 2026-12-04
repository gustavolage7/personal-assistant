// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { classifySecretKey, loadSecretKey } from '../../scripts/admin/lib/config.ts';
import { generateTemporaryPassword } from '../../scripts/admin/lib/password.ts';

describe('generateTemporaryPassword', () => {
  it('gera 24 caracteres com todas as classes e sem caracteres ambíguos', () => {
    for (let i = 0; i < 200; i++) {
      const password = generateTemporaryPassword();
      expect(password).toHaveLength(24);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[2-9]/);
      expect(password).toMatch(/[-_.@#%+=!]/);
      expect(password).not.toMatch(/[0O1lI]/);
    }
  });

  it('não repete senhas', () => {
    const set = new Set(Array.from({ length: 500 }, () => generateTemporaryPassword()));
    expect(set.size).toBe(500);
  });

  it('recusa comprimento fraco', () => {
    expect(() => generateTemporaryPassword(8)).toThrow();
  });
});

describe('secret key', () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  const jwt = (role: string) =>
    `x.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.y`;

  it('classifica secret key e service_role; rejeita publishable e anon', () => {
    expect(classifySecretKey('sb_secret_abc')).toBe('secret');
    expect(classifySecretKey(jwt('service_role'))).toBe('service_role_jwt');
    expect(classifySecretKey('sb_publishable_abc')).toBeNull();
    expect(classifySecretKey(jwt('anon'))).toBeNull();
  });

  it('loadSecretKey falha com mensagem clara sem expor o conteúdo', () => {
    dir = mkdtempSync(join(tmpdir(), 'pa-secret-'));
    expect(() => loadSecretKey(dir)).toThrow(/secret.txt não encontrado/);

    writeFileSync(join(dir, 'secret.txt'), 'sb_publishable_conteudo_errado\n');
    let message = '';
    try {
      loadSecretKey(dir);
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(/não parece ser uma secret key/);
    expect(message).not.toContain('conteudo_errado');

    writeFileSync(join(dir, 'secret.txt'), 'sb_secret_valida\n');
    expect(loadSecretKey(dir)).toBe('sb_secret_valida');
  });

  it('aceita a chave com rótulo e recusa mais de uma chave diferente', () => {
    dir = mkdtempSync(join(tmpdir(), 'pa-secret-'));
    for (const content of ['SECRET_KEY=sb_secret_abc-1_2', 'secret: sb_secret_abc-1_2\n', '  sb_secret_abc-1_2  ']) {
      writeFileSync(join(dir, 'secret.txt'), content);
      expect(loadSecretKey(dir)).toBe('sb_secret_abc-1_2');
    }
    writeFileSync(join(dir, 'secret.txt'), 'a=sb_secret_um\nb=sb_secret_dois\n');
    expect(() => loadSecretKey(dir)).toThrow(/não parece ser uma secret key/);
  });
});
