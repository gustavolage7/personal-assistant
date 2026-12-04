import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { agendaEditPath, paths } from '@/app/paths';
import {
  Button,
  buttonClassName,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  useToast,
} from '@/components/ui';
import { agendaStatus } from '@/domain/agenda';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatDate, formatDateTime, formatTime } from '@/lib/datetime';
import { getUserMessage } from '@/lib/errors';
import { AgendaStatusBadge } from '../components/AgendaStatusBadge';
import { ReminderSettings } from '../components/ReminderSettings';
import {
  useAgendaEvent,
  useDeleteAgendaEvent,
  useSetAgendaLifecycle,
  useToggleRequirement,
  useUserTimezone,
} from '../hooks/agendaQueries';
import styles from '../Agenda.module.css';

export function EventDetailPage() {
  const { eventId = '' } = useParams();
  const query = useAgendaEvent(eventId);
  const timezone = useUserTimezone();
  const navigate = useNavigate();
  const toast = useToast();
  const lifecycle = useSetAgendaLifecycle();
  const toggle = useToggleRequirement();
  const remove = useDeleteAgendaEvent();
  const [confirmDelete, setConfirmDelete] = useState(false);
  useDocumentTitle(query.data?.title ?? 'Compromisso');

  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState message={getUserMessage(query.error)} onRetry={() => void query.refetch()} />;
  const event = query.data;
  if (!event) {
    return (
      <EmptyState
        title="Compromisso não encontrado"
        description="Ele pode ter sido excluído ou você não tem acesso a ele."
        action={
          <Link to={paths.agenda} className={buttonClassName('secondary')}>
            Voltar para a Agenda
          </Link>
        }
      />
    );
  }

  const status = agendaStatus(event);
  const active = event.lifecycle === 'planned';
  const actionError = lifecycle.error ?? toggle.error ?? remove.error;

  const when = event.allDay
    ? `${formatDate(event.startsAt, timezone)} · dia inteiro`
    : `${formatDateTime(event.startsAt, timezone)}${event.endsAt ? ` até ${formatTime(event.endsAt, timezone)}` : ''}`;

  const setLifecycle = (next: 'planned' | 'done' | 'cancelled', message: string) =>
    lifecycle.mutate({ id: event.id, lifecycle: next }, { onSuccess: () => toast.show({ tone: 'success', title: message }) });

  return (
    <>
      <Link to={paths.agenda} className={styles.back}>
        ← Agenda
      </Link>
      <PageHeader title={event.title} description={when} />

      <div className={styles.detail}>
        <div className={styles.eventMeta}>
          <AgendaStatusBadge event={event} />
          {!event.isOwner && <span>Compartilhado com você{event.canEdit ? ' (pode editar)' : ' (somente leitura)'}</span>}
        </div>

        {actionError != null && <p role="alert" className={styles.alert}>{getUserMessage(actionError)}</p>}

        {(event.location || event.description) && (
          <Card className={styles.detailCard}>
            {event.location && (
              <p>
                <strong>Local:</strong> {event.location}
              </p>
            )}
            {event.description && <p className={styles.preserveLines}>{event.description}</p>}
          </Card>
        )}

        {event.requirements.length > 0 && (
          <Card className={styles.detailCard} aria-labelledby="req-title">
            <h2 id="req-title" className={styles.sectionTitle}>
              Requisitos
            </h2>
            {status === 'ready' && <p className={styles.muted}>Tudo pronto! Marque como concluído quando realizar a atividade.</p>}
            <ul className={styles.checklist}>
              {event.requirements.map((r) => (
                <li key={r.id}>
                  <label className={styles.checkItem}>
                    <input
                      type="checkbox"
                      checked={Boolean(r.fulfilledAt)}
                      disabled={!event.canEdit || !active || toggle.isPending}
                      onChange={(e) => toggle.mutate({ id: r.id, fulfilled: e.target.checked })}
                    />
                    <span className={r.fulfilledAt ? styles.fulfilled : undefined}>
                      {r.text}
                      {r.quantity !== null && ` — ${String(r.quantity).replace('.', ',')}${r.unit ? ` ${r.unit}` : ''}`}
                      {!r.required && <em className={styles.muted}> (opcional)</em>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {event.reason && (
          <Card className={styles.detailCard}>
            <h2 className={styles.sectionTitle}>Motivo</h2>
            <p className={styles.preserveLines}>{event.reason}</p>
          </Card>
        )}

        <ReminderSettings event={event} />

        {event.canEdit && (
          <div className={styles.actions}>
            {active && (
              <>
                <Link to={agendaEditPath(event.id)} className={buttonClassName('secondary')}>
                  Editar
                </Link>
                <Button variant="secondary" loading={lifecycle.isPending} onClick={() => setLifecycle('cancelled', 'Compromisso cancelado.')}>
                  Cancelar compromisso
                </Button>
                <Button loading={lifecycle.isPending} onClick={() => setLifecycle('done', 'Compromisso concluído.')}>
                  Marcar como concluído
                </Button>
              </>
            )}
            {!active && (
              <Button variant="secondary" loading={lifecycle.isPending} onClick={() => setLifecycle('planned', 'Compromisso reaberto.')}>
                Reabrir
              </Button>
            )}
            {event.isOwner && (
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                Excluir
              </Button>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Excluir compromisso?"
        description={`“${event.title}” e seus requisitos serão excluídos definitivamente.`}
        confirmLabel="Excluir"
        loading={remove.isPending}
        onConfirm={() =>
          remove.mutate(event.id, {
            onSuccess: () => {
              setConfirmDelete(false);
              toast.show({ tone: 'success', title: 'Compromisso excluído.' });
              void navigate(paths.agenda, { replace: true });
            },
            onError: () => setConfirmDelete(false),
          })
        }
      />
    </>
  );
}
