import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { agendaEventPath, paths } from '@/app/paths';
import { buttonClassName, EmptyState, ErrorState, LoadingState, PageHeader, useToast } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { utcToZoned } from '@/lib/datetime';
import { getUserMessage } from '@/lib/errors';
import { EventForm } from '../components/EventForm';
import { emptyEventForm, eventToForm } from '../eventForm';
import { useAgendaEvent, useSaveAgendaEvent, useUserTimezone } from '../hooks/agendaQueries';

export function NewEventPage() {
  useDocumentTitle('Novo compromisso');
  const timezone = useUserTimezone();
  const save = useSaveAgendaEvent();
  const navigate = useNavigate();
  const toast = useToast();
  const initial = useMemo(() => emptyEventForm(utcToZoned(new Date(), timezone).date), [timezone]);

  return (
    <>
      <PageHeader title="Novo compromisso" />
      <EventForm
        initial={initial}
        timezone={timezone}
        submitLabel="Salvar compromisso"
        saving={save.isPending}
        error={save.error}
        onCancel={() => void navigate(paths.agenda)}
        onSubmit={(input) =>
          save.mutate(
            { id: null, input },
            {
              onSuccess: (id) => {
                toast.show({ tone: 'success', title: 'Compromisso criado.' });
                void navigate(agendaEventPath(id), { replace: true });
              },
            },
          )
        }
      />
    </>
  );
}

export function EditEventPage() {
  const { eventId = '' } = useParams();
  const query = useAgendaEvent(eventId);
  const save = useSaveAgendaEvent();
  const navigate = useNavigate();
  const toast = useToast();
  useDocumentTitle('Editar compromisso');

  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorState message={getUserMessage(query.error)} onRetry={() => void query.refetch()} />;
  const event = query.data;
  if (!event || !event.canEdit) {
    return (
      <EmptyState
        title={event ? 'Você não pode editar este compromisso' : 'Compromisso não encontrado'}
        action={
          <Link to={paths.agenda} className={buttonClassName('secondary')}>
            Voltar para a Agenda
          </Link>
        }
      />
    );
  }

  return (
    <>
      <PageHeader title="Editar compromisso" />
      <EventForm
        initial={eventToForm(event)}
        timezone={event.timezone}
        submitLabel="Salvar alterações"
        saving={save.isPending}
        error={save.error}
        onCancel={() => void navigate(agendaEventPath(event.id))}
        onSubmit={(input) =>
          save.mutate(
            { id: event.id, input },
            {
              onSuccess: () => {
                toast.show({ tone: 'success', title: 'Alterações salvas.' });
                void navigate(agendaEventPath(event.id), { replace: true });
              },
            },
          )
        }
      />
    </>
  );
}
