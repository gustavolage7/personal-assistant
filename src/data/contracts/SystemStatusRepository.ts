export interface SystemStatus {
  /** O backend respondeu e está operacional. */
  online: true;
  checkedAt: Date;
}

/**
 * Verificação de conectividade com o backend. Lança `AppError`
 * ('network' | 'timeout' | 'service_unavailable' | 'config') em caso de falha.
 */
export interface SystemStatusRepository {
  check(): Promise<SystemStatus>;
}
