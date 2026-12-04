import type { AgendaEvent, AgendaEventInput, AgendaLifecycle } from '@/domain/agenda';

export type AgendaPeriod = 'upcoming' | 'past' | 'all';

export interface AgendaListParams {
  period: AgendaPeriod;
  /** Início de "hoje" (UTC) para separar próximos/passados. */
  now: Date;
  search?: string;
  offset: number;
  limit: number;
}

export interface AgendaPage {
  items: AgendaEvent[];
  hasMore: boolean;
}

/**
 * Agenda do usuário atual. O servidor só devolve eventos próprios ou
 * explicitamente compartilhados (RLS); permissões de edição vêm calculadas.
 */
export interface AgendaRepository {
  list(params: AgendaListParams): Promise<AgendaPage>;
  get(id: string): Promise<AgendaEvent | null>;
  /** Cria (id null) ou atualiza evento e requisitos numa única transação. Retorna o id. */
  save(id: string | null, input: AgendaEventInput): Promise<string>;
  setLifecycle(id: string, lifecycle: AgendaLifecycle): Promise<void>;
  setRequirementFulfilled(requirementId: string, fulfilled: boolean): Promise<void>;
  remove(id: string): Promise<void>;
}
