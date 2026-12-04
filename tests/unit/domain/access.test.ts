import { describe, expect, it } from 'vitest';
import {
  canEdit,
  canManage,
  canRead,
  canShare,
  type Actor,
  type RecordAccessDescriptor,
} from '@/domain/access';

const A = 'user-a';
const B = 'user-b';
const C = 'user-c';
const GROUP = 'group-1';

const actor = (userId: string, groups: string[] = []): Actor => ({
  userId,
  activeGroupIds: new Set(groups),
});

const record = (overrides: Partial<RecordAccessDescriptor> = {}): RecordAccessDescriptor => ({
  ownerUserId: A,
  visibility: 'private',
  groupId: null,
  grants: [],
  ...overrides,
});

describe('contrato de acesso por registro', () => {
  it('registro privado: somente o proprietário lê, edita, compartilha e gerencia', () => {
    const r = record();
    expect([canRead(r, actor(A)), canEdit(r, actor(A)), canShare(r, actor(A)), canManage(r, actor(A))]).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(canRead(r, actor(B, [GROUP]))).toBe(false);
    expect(canEdit(r, actor(B, [GROUP]))).toBe(false);
  });

  it('visibilidade de grupo: membro ativo lê, mas não edita', () => {
    const r = record({ visibility: 'group', groupId: GROUP });
    expect(canRead(r, actor(B, [GROUP]))).toBe(true);
    expect(canEdit(r, actor(B, [GROUP]))).toBe(false);
    expect(canShare(r, actor(B, [GROUP]))).toBe(false);
  });

  it('visibilidade de grupo: quem não é membro ativo (ou saiu) não lê', () => {
    const r = record({ visibility: 'group', groupId: GROUP });
    expect(canRead(r, actor(C))).toBe(false);
    expect(canRead(r, actor(C, ['outro-grupo']))).toBe(false);
  });

  it('seleção individual: leitura e edição são permissões distintas', () => {
    const r = record({
      visibility: 'selected',
      grants: [
        { userId: B, permission: 'read' },
        { userId: C, permission: 'edit' },
      ],
    });
    expect(canRead(r, actor(B))).toBe(true);
    expect(canEdit(r, actor(B))).toBe(false);
    expect(canRead(r, actor(C))).toBe(true);
    expect(canEdit(r, actor(C))).toBe(true);
    expect(canShare(r, actor(C))).toBe(false);
  });

  it('concessões são ignoradas quando o registro volta a ser privado (revogação)', () => {
    const r = record({ visibility: 'private', grants: [{ userId: B, permission: 'edit' }] });
    expect(canRead(r, actor(B))).toBe(false);
    expect(canEdit(r, actor(B))).toBe(false);
  });

  it('seleção individual não é herdada pelo grupo', () => {
    const r = record({
      visibility: 'selected',
      groupId: GROUP,
      grants: [{ userId: B, permission: 'read' }],
    });
    expect(canRead(r, actor(C, [GROUP]))).toBe(false);
  });
});
