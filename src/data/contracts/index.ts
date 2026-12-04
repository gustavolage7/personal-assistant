import type { AuthRepository } from './AuthRepository';
import type { SystemStatusRepository } from './SystemStatusRepository';

export type { AuthRepository } from './AuthRepository';
export type { SystemStatus, SystemStatusRepository } from './SystemStatusRepository';

/**
 * Conjunto de repositórios disponível para a aplicação. Cada etapa adiciona
 * os seus (agenda, finance, ...) sem que as telas conheçam a implementação.
 */
export interface Repositories {
  auth: AuthRepository;
  systemStatus: SystemStatusRepository;
}
