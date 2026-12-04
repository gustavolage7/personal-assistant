import type { AuthRepository, Repositories, SystemStatusRepository } from '@/data/contracts';
import type { AuthSession } from '@/domain/auth';
import { AppError } from '@/lib/errors';

export const fakeSession: AuthSession = {
  userId: '00000000-0000-4000-8000-00000000000a',
  email: 'usuario.a@exemplo.test',
  expiresAt: null,
};

export function createFakeAuth(initial: AuthSession | null): AuthRepository & {
  emit(session: AuthSession | null): void;
} {
  let listeners: ((session: AuthSession | null) => void)[] = [];
  let current = initial;
  return {
    getSession: () => Promise.resolve(current),
    onSessionChange(listener) {
      listeners.push(listener);
      return () => {
        listeners = listeners.filter((l) => l !== listener);
      };
    },
    signOut() {
      current = null;
      listeners.forEach((l) => l(null));
      return Promise.resolve();
    },
    emit(session) {
      current = session;
      listeners.forEach((l) => l(session));
    },
  };
}

export const onlineStatus: SystemStatusRepository = {
  check: () => Promise.resolve({ online: true, checkedAt: new Date('2026-12-04T12:00:00Z') }),
};

export const offlineStatus: SystemStatusRepository = {
  check: () => Promise.reject(new AppError('network')),
};

export function createFakeRepositories(overrides: Partial<Repositories> = {}): Repositories {
  return {
    auth: createFakeAuth(fakeSession),
    systemStatus: onlineStatus,
    ...overrides,
  };
}
