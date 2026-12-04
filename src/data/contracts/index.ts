import type { AccountRepository } from './AccountRepository';
import type { AgendaRepository } from './AgendaRepository';
import type { AuthRepository } from './AuthRepository';
import type { NotificationRepository } from './NotificationRepository';
import type { SystemStatusRepository } from './SystemStatusRepository';

export type { AccountRepository, ProfileChanges } from './AccountRepository';
export type { AgendaListParams, AgendaPage, AgendaPeriod, AgendaRepository } from './AgendaRepository';
export type { AuthRepository } from './AuthRepository';
export type { NotificationPage, NotificationRepository } from './NotificationRepository';
export type { SystemStatus, SystemStatusRepository } from './SystemStatusRepository';

/**
 * Conjunto de repositórios disponível para a aplicação. Cada etapa adiciona
 * os seus (agenda, finance, ...) sem que as telas conheçam a implementação.
 */
export interface Repositories {
  auth: AuthRepository;
  account: AccountRepository;
  agenda: AgendaRepository;
  notifications: NotificationRepository;
  systemStatus: SystemStatusRepository;
}
