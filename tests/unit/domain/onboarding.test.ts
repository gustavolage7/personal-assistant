import { describe, expect, it } from 'vitest';
import { resolveAccessState } from '@/domain/onboarding';
import { unmetPasswordRules } from '@/domain/password';
import { fakeNotice, makeProfile } from '../../support/fakeRepositories';

describe('resolveAccessState', () => {
  it('sem perfil', () => expect(resolveAccessState(null, fakeNotice).kind).toBe('missing_profile'));
  it('bloqueado tem prioridade', () =>
    expect(resolveAccessState(makeProfile({ status: 'blocked', mustChangePassword: true }), fakeNotice).kind).toBe(
      'blocked',
    ));
  it('aviso antes da senha', () =>
    expect(
      resolveAccessState(makeProfile({ mustChangePassword: true, betaNoticeVersionAccepted: null }), fakeNotice).kind,
    ).toBe('needs_notice'));
  it('versão antiga aceita exige novo aceite', () =>
    expect(resolveAccessState(makeProfile({ betaNoticeVersionAccepted: '2025.9' }), fakeNotice).kind).toBe(
      'needs_notice',
    ));
  it('depois do aviso, a senha', () =>
    expect(resolveAccessState(makeProfile({ mustChangePassword: true }), fakeNotice).kind).toBe('needs_password'));
  it('pronto', () => expect(resolveAccessState(makeProfile(), fakeNotice).kind).toBe('ready'));
});

describe('política de senha', () => {
  it('exige tamanho mínimo, letra e número', () => {
    expect(unmetPasswordRules('curta1').map((r) => r.id)).toEqual(['length']);
    expect(unmetPasswordRules('somenteletrasaqui').map((r) => r.id)).toEqual(['number']);
    expect(unmetPasswordRules('123456789012').map((r) => r.id)).toEqual(['letter']);
    expect(unmetPasswordRules('SenhaValida2026')).toEqual([]);
  });
  it('respeita o limite de 72 bytes do bcrypt', () => {
    expect(unmetPasswordRules('a1'.repeat(37)).map((r) => r.id)).toEqual(['max']);
  });
});
