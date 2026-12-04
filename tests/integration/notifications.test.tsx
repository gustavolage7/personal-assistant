import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { appRoutes } from '@/app/routes';
import { createFakeAgenda, makeEvent } from '../support/fakeAgenda';
import { createFakeNotifications, makeNotification } from '../support/fakeNotifications';
import { createFakeRepositories, fakeSession } from '../support/fakeRepositories';

function setup(path: string, deps: { agenda?: ReturnType<typeof createFakeAgenda>; notifications?: ReturnType<typeof createFakeNotifications> }) {
  const agenda = deps.agenda ?? createFakeAgenda(fakeSession.userId);
  const notifications = deps.notifications ?? createFakeNotifications();
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AppProviders repositories={createFakeRepositories({ agenda, notifications })} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { router, agenda, notifications, user: userEvent.setup() };
}

describe('lembretes e notificações', () => {
  it('lembretes são pessoais e ligam/desligam por antecedência', async () => {
    const event = makeEvent({ title: 'Manutenção da pia' });
    const { user, agenda } = setup(`/agenda/${event.id}`, { agenda: createFakeAgenda(fakeSession.userId, [event]) });

    const fieldset = await screen.findByRole('group', { name: 'Meus lembretes' });
    await user.click(within(fieldset).getByLabelText('4 dias antes'));
    await user.click(within(fieldset).getByLabelText('1 hora antes'));
    await waitFor(() => expect(agenda.events.get(event.id)!.myReminders.sort()).toEqual([5760, 60].sort()));
    expect(within(fieldset).getByLabelText('4 dias antes')).toBeChecked();

    await user.click(within(fieldset).getByLabelText('4 dias antes'));
    await waitFor(() => expect(agenda.events.get(event.id)!.myReminders).toEqual([60]));
  });

  it('compromisso concluído não permite configurar lembretes', async () => {
    const event = makeEvent({ lifecycle: 'done' });
    setup(`/agenda/${event.id}`, { agenda: createFakeAgenda(fakeSession.userId, [event]) });
    expect(await screen.findByLabelText('1 dia antes')).toBeDisabled();
  });

  it('sino mostra a contagem de não lidas', async () => {
    setup('/', { notifications: createFakeNotifications([makeNotification(), makeNotification()]) });
    expect(await screen.findByRole('link', { name: 'Notificações: 2 não lidas' })).toBeInTheDocument();
  });

  it('central: não lidas/todas, marcar lida, abrir a origem', async () => {
    const event = makeEvent({ title: 'Dentista' });
    const notifications = createFakeNotifications([
      makeNotification({ title: 'Lembrete: Dentista', relatedEntityId: event.id }),
      makeNotification({ title: 'Já lida', readAt: new Date() }),
    ]);
    const { user, router } = setup('/notificacoes', {
      agenda: createFakeAgenda(fakeSession.userId, [event]),
      notifications,
    });

    expect(await screen.findByText('Lembrete: Dentista')).toBeInTheDocument();
    expect(screen.queryByText('Já lida')).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Todas' }));
    expect(await screen.findByText('Já lida')).toBeInTheDocument();

    const item = screen.getByText('Lembrete: Dentista').closest('article')!;
    await user.click(within(item).getByRole('button', { name: 'Abrir' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Dentista' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/agenda/${event.id}`);
    expect(notifications.items[0]!.readAt).not.toBeNull();
  });

  it('origem excluída ou sem acesso mostra mensagem neutra', async () => {
    const notifications = createFakeNotifications([
      makeNotification({ title: 'Lembrete: removido', relatedEntityId: '00000000-0000-4000-8000-0000000000ff' }),
    ]);
    const { user } = setup('/notificacoes', { notifications });
    await user.click(await screen.findByRole('button', { name: 'Abrir' }));
    expect(await screen.findByText('Compromisso não encontrado')).toBeInTheDocument();
  });

  it('marcar todas como lidas zera o sino', async () => {
    const notifications = createFakeNotifications([makeNotification(), makeNotification()]);
    const { user } = setup('/notificacoes', { notifications });
    await user.click(await screen.findByRole('button', { name: 'Marcar todas como lidas' }));
    expect(await screen.findByText('Nenhuma notificação não lida')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('link', { name: /não lida/ })).not.toBeInTheDocument());
  });
});

describe('calendário', () => {
  it('mostra os compromissos do mês e navega entre meses', async () => {
    const today = new Date();
    const event = makeEvent({ title: 'Consulta fictícia', startsAt: new Date(today.getTime() + 60 * 60_000) });
    const { user } = setup('/agenda', { agenda: createFakeAgenda(fakeSession.userId, [event]) });

    await user.click(await screen.findByText('Calendário'));
    expect(await screen.findByRole('grid')).toBeInTheDocument();
    // Evento 1h à frente pode cair no mês seguinte só na virada do mês.
    const link = screen.queryByRole('link', { name: /Consulta fictícia/ });
    if (!link) await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    expect(await screen.findByRole('link', { name: /Consulta fictícia/ })).toHaveAttribute('href', `/agenda/${event.id}`);

    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    await user.click(screen.getByRole('button', { name: 'Próximo mês' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: /Consulta fictícia/ })).not.toBeInTheDocument());
  });
});
