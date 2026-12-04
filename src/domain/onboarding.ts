import type { Profile } from './profile';

export interface BetaNotice {
  version: string;
  text: string;
  publishedAt: Date;
}

/**
 * Estado de acesso de uma conta autenticada (doc 03). A interface usa este
 * estado para decidir a navegação; o banco aplica as mesmas regras
 * (private.is_onboarded) para que requisições diretas não burlem o gate.
 */
export type AccessState =
  | { kind: 'missing_profile' }
  | { kind: 'blocked' }
  | { kind: 'needs_notice'; notice: BetaNotice }
  | { kind: 'needs_password' }
  | { kind: 'ready' };

export function resolveAccessState(profile: Profile | null, currentNotice: BetaNotice | null): AccessState {
  if (!profile) return { kind: 'missing_profile' };
  if (profile.status !== 'active') return { kind: 'blocked' };
  // Ordem visual do doc 03: aviso → senha.
  if (currentNotice && profile.betaNoticeVersionAccepted !== currentNotice.version) {
    return { kind: 'needs_notice', notice: currentNotice };
  }
  if (profile.mustChangePassword) return { kind: 'needs_password' };
  return { kind: 'ready' };
}
