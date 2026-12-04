import type {
  AccountRepository,
  AuthRepository,
  Repositories,
  SystemStatusRepository,
} from '@/data/contracts';
import type { AuthSession } from '@/domain/auth';
import type { BetaNotice } from '@/domain/onboarding';
import type { Profile } from '@/domain/profile';
import { AppError } from '@/lib/errors';
import { createFakeAgenda } from './fakeAgenda';
import { createFakeNotifications } from './fakeNotifications';

export const fakeSession: AuthSession = {
  userId: '00000000-0000-4000-8000-00000000000a',
  email: 'usuario.a@exemplo.test',
  expiresAt: null,
};

/** Senha fictícia usada apenas nos testes. */
export const FAKE_PASSWORD = 'senha-ficticia-123';

export const fakeNotice: BetaNotice = {
  version: '2026.1',
  text: 'Ambiente experimental. Texto fictício do aviso para testes.',
  publishedAt: new Date('2026-12-01T12:00:00Z'),
};

export function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: fakeSession.userId,
    displayName: 'Pessoa A',
    timezone: 'America/Sao_Paulo',
    status: 'active',
    mustChangePassword: false,
    betaNoticeVersionAccepted: fakeNotice.version,
    createdAt: new Date('2026-12-01T12:00:00Z'),
    updatedAt: new Date('2026-12-01T12:00:00Z'),
    ...overrides,
  };
}

/** Estado compartilhado que simula o servidor (Auth + banco). */
export interface FakeServer {
  profile: Profile | null;
  notice: BetaNotice | null;
  password: string;
  isAdmin: boolean;
  calls: string[];
}

export function createFakeServer(overrides: Partial<FakeServer> = {}): FakeServer {
  return {
    profile: makeProfile(),
    notice: fakeNotice,
    password: FAKE_PASSWORD,
    isAdmin: false,
    calls: [],
    ...overrides,
  };
}

export function createFakeAuth(
  initial: AuthSession | null,
  server: FakeServer = createFakeServer(),
): AuthRepository & { emit(session: AuthSession | null): void } {
  let listeners: ((session: AuthSession | null) => void)[] = [];
  let current = initial;
  const emit = (session: AuthSession | null) => {
    current = session;
    listeners.forEach((l) => l(session));
  };
  return {
    getSession: () => Promise.resolve(current),
    onSessionChange(listener) {
      listeners.push(listener);
      return () => {
        listeners = listeners.filter((l) => l !== listener);
      };
    },
    signInWithPassword(email, password) {
      server.calls.push('signIn');
      if (email !== fakeSession.email || password !== server.password) {
        return Promise.reject(new AppError('invalid_credentials'));
      }
      emit(fakeSession);
      return Promise.resolve(fakeSession);
    },
    verifyCurrentPassword(password) {
      server.calls.push('verify');
      return password === server.password ? Promise.resolve() : Promise.reject(new AppError('invalid_credentials'));
    },
    updatePassword(newPassword) {
      server.calls.push('updatePassword');
      if (newPassword === server.password) return Promise.reject(new AppError('same_password'));
      server.password = newPassword;
      // Simula o trigger do banco: a troca efetiva libera a trava.
      if (server.profile) server.profile = { ...server.profile, mustChangePassword: false };
      return Promise.resolve();
    },
    signOut() {
      emit(null);
      return Promise.resolve();
    },
    emit,
  };
}

export function createFakeAccount(server: FakeServer): AccountRepository {
  return {
    getOwnProfile: () => Promise.resolve(server.profile),
    updateOwnProfile(changes) {
      server.calls.push('updateProfile');
      if (!server.profile) return Promise.reject(new AppError('forbidden'));
      server.profile = { ...server.profile, ...changes, updatedAt: new Date() };
      return Promise.resolve(server.profile);
    },
    getCurrentBetaNotice: () => Promise.resolve(server.notice),
    acceptBetaNotice(version) {
      server.calls.push(`accept:${version}`);
      if (!server.profile || version !== server.notice?.version) {
        return Promise.reject(new AppError('validation'));
      }
      server.profile = { ...server.profile, betaNoticeVersionAccepted: version };
      return Promise.resolve();
    },
    isPlatformAdmin: () => Promise.resolve(server.isAdmin),
  };
}

export const onlineStatus: SystemStatusRepository = {
  check: () => Promise.resolve({ online: true, checkedAt: new Date('2026-12-04T12:00:00Z') }),
};

export const offlineStatus: SystemStatusRepository = {
  check: () => Promise.reject(new AppError('network')),
};

export function createFakeRepositories(
  overrides: Partial<Repositories> = {},
  server: FakeServer = createFakeServer(),
): Repositories {
  return {
    auth: createFakeAuth(fakeSession, server),
    account: createFakeAccount(server),
    agenda: createFakeAgenda(fakeSession.userId),
    notifications: createFakeNotifications(),
    systemStatus: onlineStatus,
    ...overrides,
  };
}
