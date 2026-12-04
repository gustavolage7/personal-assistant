import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { appRoutes } from '@/app/routes';
import type { AgendaEvent } from '@/domain/agenda';
import { createFakeAgenda, makeEvent } from '../support/fakeAgenda';
import { createFakeRepositories, fakeSession } from '../support/fakeRepositories';

function setup(path: string, events: AgendaEvent[] = []) {
  const agenda = createFakeAgenda(fakeSession.userId, events);
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AppProviders repositories={createFakeRepositories({ agenda })} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { router, agenda, user: userEvent.setup() };
}

describe('Agenda', () => {
  it('lista vazia orienta a criar o primeiro compromisso', async () => {
    setup('/agenda');
    expect(await screen.findByText('Nenhum compromisso encontrado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Novo compromisso' })).toHaveAttribute('href', '/agenda/novo');
  });

  it('cria compromisso simples e abre o detalhe', async () => {
    const { user, router, agenda } = setup('/agenda/novo');

    await user.click(await screen.findByRole('button', { name: 'Salvar compromisso' }));
    expect(screen.getByText('Informe o título.')).toBeInTheDocument();
    expect(agenda.events.size).toBe(0);

    await user.type(screen.getByLabelText(/^Título/), 'Ir ao médico');
    await user.clear(screen.getByLabelText(/^Início/));
    await user.type(screen.getByLabelText(/^Início/), '14:30');
    await user.click(screen.getByRole('button', { name: 'Salvar compromisso' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Ir ao médico' })).toBeInTheDocument();
    expect(router.state.location.pathname).toMatch(/^\/agenda\/[0-9a-f-]{36}$/);
    const saved = [...agenda.events.values()][0]!;
    expect(saved.kind).toBe('simple');
    expect(saved.timezone).toBe('America/Sao_Paulo');
    expect(screen.getByText('Planejado')).toBeInTheDocument();
  });

  it('completo: 3 seções; alternar o modo não apaga dados; requisitos calculam o estado', async () => {
    const { user, agenda } = setup('/agenda/novo');

    await user.type(await screen.findByLabelText(/^Título/), 'Manutenção da pia');
    await user.click(screen.getByText('Completo'));
    expect(screen.getByRole('heading', { name: '2. Requisitos' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '3. Motivo da atividade' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ Adicionar requisito' }));
    await user.type(screen.getByLabelText('Requisito 1'), 'Veda-rosca');
    await user.click(screen.getByRole('button', { name: '+ Adicionar requisito' }));
    await user.type(screen.getByLabelText('Requisito 2'), 'Joelho');
    await user.type(screen.getByLabelText('Motivo (opcional)'), 'Vazamento');

    await user.click(screen.getByText('Simples'));
    expect(screen.queryByLabelText('Requisito 1')).not.toBeInTheDocument();
    await user.click(screen.getByText('Completo'));
    expect(screen.getByLabelText('Requisito 1')).toHaveValue('Veda-rosca');
    expect(screen.getByLabelText('Motivo (opcional)')).toHaveValue('Vazamento');

    await user.click(screen.getByRole('button', { name: 'Salvar compromisso' }));
    expect(await screen.findByText('Preparação pendente')).toBeInTheDocument();
    expect(screen.getByText('Vazamento')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /Veda-rosca/ }));
    await user.click(screen.getByRole('checkbox', { name: /Joelho/ }));
    expect(await screen.findByText('Pronto')).toBeInTheDocument();
    // "Pronto" não conclui sozinho.
    expect([...agenda.events.values()][0]!.lifecycle).toBe('planned');

    await user.click(screen.getByRole('button', { name: 'Marcar como concluído' }));
    expect(await screen.findByText('Concluído')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reabrir' })).toBeInTheDocument();
  });

  it('valida requisito vazio mesmo com a seção oculta', async () => {
    const { user, agenda } = setup('/agenda/novo');
    await user.type(await screen.findByLabelText(/^Título/), 'Evento');
    await user.click(screen.getByText('Completo'));
    await user.click(screen.getByRole('button', { name: '+ Adicionar requisito' }));
    await user.click(screen.getByText('Simples'));
    await user.click(screen.getByRole('button', { name: 'Salvar compromisso' }));
    expect(await screen.findByText('Descreva o requisito.')).toBeInTheDocument();
    expect(agenda.events.size).toBe(0);
  });

  it('lista agrupa por dia, busca pelo título e filtra por estado', async () => {
    const { user } = setup('/agenda', [
      makeEvent({ title: 'Dentista' }),
      makeEvent({ title: 'Reunião da escola', lifecycle: 'cancelled' }),
    ]);
    expect(await screen.findByRole('link', { name: 'Dentista' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reunião da escola' })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Estado'), 'cancelled');
    expect(screen.queryByRole('link', { name: 'Dentista' })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Estado'), '');
    await user.type(screen.getByLabelText('Buscar pelo título'), 'denti');
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Reunião da escola' })).not.toBeInTheDocument());
    expect(await screen.findByRole('link', { name: 'Dentista' })).toBeInTheDocument();
  });

  it('evento compartilhado somente leitura não oferece edição', async () => {
    const shared = makeEvent({
      title: 'Evento de outra pessoa',
      ownerUserId: '00000000-0000-4000-8000-00000000000b',
      isOwner: false,
      canEdit: false,
      visibility: 'selected',
      requirements: [{ id: 'r1', text: 'Item', quantity: null, unit: null, required: true, fulfilledAt: null }],
    });
    setup(`/agenda/${shared.id}`, [shared]);
    expect(await screen.findByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Item/ })).toBeDisabled();
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument();
  });

  it('id inexistente ou sem acesso mostra mensagem neutra', async () => {
    setup('/agenda/00000000-0000-4000-8000-999999999999');
    expect(await screen.findByText('Compromisso não encontrado')).toBeInTheDocument();
  });

  it('editar preserva requisitos atendidos', async () => {
    const event = makeEvent({
      title: 'Viagem',
      kind: 'complete',
      requirements: [{ id: 'r1', text: 'Mala', quantity: null, unit: null, required: true, fulfilledAt: new Date() }],
    });
    const { user, agenda } = setup(`/agenda/${event.id}/editar`, [event]);
    const title = await screen.findByLabelText(/^Título/);
    await user.clear(title);
    await user.type(title, 'Viagem de férias');
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Viagem de férias' })).toBeInTheDocument();
    expect(agenda.events.get(event.id)!.requirements[0]!.fulfilledAt).not.toBeNull();
    expect(screen.getByText('Pronto')).toBeInTheDocument();
  });

  it('excluir pede confirmação e volta para a lista', async () => {
    const event = makeEvent({ title: 'Para excluir' });
    const { user, router, agenda } = setup(`/agenda/${event.id}`, [event]);
    await user.click(await screen.findByRole('button', { name: 'Excluir' }));
    const dialog = await screen.findByRole('dialog');
    expect(agenda.events.size).toBe(1);
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/agenda'));
    expect(agenda.events.size).toBe(0);
  });
});
