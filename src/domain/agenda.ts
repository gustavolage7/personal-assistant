import type { RecordVisibility } from './access';

/** Ciclo de vida gravado no banco. */
export type AgendaLifecycle = 'planned' | 'done' | 'cancelled';
/** Estado exibido: "preparing"/"ready" são calculados pelos requisitos (doc 04). */
export type AgendaStatus = 'planned' | 'preparing' | 'ready' | 'done' | 'cancelled';
export type AgendaKind = 'simple' | 'complete';

export interface AgendaRequirement {
  id: string;
  text: string;
  quantity: number | null;
  unit: string | null;
  required: boolean;
  fulfilledAt: Date | null;
}

export interface AgendaEvent {
  id: string;
  ownerUserId: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date | null;
  allDay: boolean;
  timezone: string;
  reason: string | null;
  lifecycle: AgendaLifecycle;
  kind: AgendaKind;
  visibility: RecordVisibility;
  requirements: AgendaRequirement[];
  /** Calculado no servidor/adaptador para o usuário atual. */
  isOwner: boolean;
  canEdit: boolean;
  /** Antecedências (minutos) dos lembretes do usuário atual. */
  myReminders: number[];
  updatedAt: Date;
}

export interface AgendaRequirementInput {
  id?: string;
  text: string;
  quantity: number | null;
  unit: string | null;
  required: boolean;
}

export interface AgendaEventInput {
  title: string;
  description: string | null;
  location: string | null;
  startsAt: Date;
  endsAt: Date | null;
  allDay: boolean;
  timezone: string;
  reason: string | null;
  kind: AgendaKind;
  requirements: AgendaRequirementInput[];
}

/**
 * Estado do evento. Data passada NÃO conclui; requisitos obrigatórios
 * atendidos = "pronto", mas "concluído" só por ação explícita. Evento sem
 * requisitos obrigatórios fica "planejado" (não é bloqueado).
 */
export function agendaStatus(event: Pick<AgendaEvent, 'lifecycle' | 'requirements'>): AgendaStatus {
  if (event.lifecycle !== 'planned') return event.lifecycle;
  const required = event.requirements.filter((r) => r.required);
  if (required.length === 0) return 'planned';
  return required.every((r) => r.fulfilledAt) ? 'ready' : 'preparing';
}

export const AGENDA_STATUS_LABEL: Record<AgendaStatus, string> = {
  planned: 'Planejado',
  preparing: 'Preparação pendente',
  ready: 'Pronto',
  done: 'Concluído',
  cancelled: 'Cancelado',
};

export function pendingRequirements(event: Pick<AgendaEvent, 'requirements'>): AgendaRequirement[] {
  return event.requirements.filter((r) => !r.fulfilledAt);
}
