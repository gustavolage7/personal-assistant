import { Badge, type BadgeTone } from '@/components/ui';
import { AGENDA_STATUS_LABEL, agendaStatus, type AgendaEvent, type AgendaStatus } from '@/domain/agenda';

const TONE: Record<AgendaStatus, BadgeTone> = {
  planned: 'info',
  preparing: 'warning',
  ready: 'success',
  done: 'neutral',
  cancelled: 'danger',
};

export function AgendaStatusBadge({ event }: { event: Pick<AgendaEvent, 'lifecycle' | 'requirements'> }) {
  const status = agendaStatus(event);
  return <Badge tone={TONE[status]}>{AGENDA_STATUS_LABEL[status]}</Badge>;
}
