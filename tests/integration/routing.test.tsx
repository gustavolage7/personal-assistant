import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { appRoutes } from '@/app/routes';
import type { Repositories } from '@/data/contracts';
import {
  createFakeAuth,
  createFakeRepositories,
  fakeSession,
  offlineStatus,
} from '../support/fakeRepositories';

function renderApp(path: string, repositories: Repositories = createFakeRepositories()) {
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AppProviders repositories={repositories} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return router;
}

describe('roteamento e shell', () => {
  it('visitante sem sessão é redirecionado ao login, que não oferece cadastro', async () => {
    const router = renderApp('/financeiro', createFakeRepositories({ auth: createFakeAuth(null) }));

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByText(/criar conta/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Solicite a redefinição ao responsável pelos testes/)).toBeInTheDocument();
  });

  it('usuário autenticado acessa o dashboard com a navegação principal', async () => {
    renderApp('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    const nav = screen.getAllByRole('navigation', { name: 'Principal' })[0]!;
    for (const label of ['Agenda', 'Financeiro', 'Compras', 'Saúde', 'Notificações', 'Feedback', 'Configurações']) {
      expect(within(nav).getByRole('link', { name: new RegExp(label) })).toBeInTheDocument();
    }
    expect(within(nav).queryByRole('link', { name: /Administração/ })).not.toBeInTheDocument();
  });

  it('usuário autenticado que abre /login vai para o app', async () => {
    const router = renderApp('/login');
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('módulo ainda não implementado aparece como "em preparação" (acesso por URL direta)', async () => {
    renderApp('/financeiro');
    expect(await screen.findByRole('heading', { level: 1, name: 'Financeiro' })).toBeInTheDocument();
    expect(screen.getByText(/será liberado na etapa 5/)).toBeInTheDocument();
  });

  it('rota inexistente exibe página 404', async () => {
    renderApp('/rota/que/nao/existe');
    expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument();
  });

  it('falha de rede exibe mensagem amigável com opção de tentar novamente', async () => {
    renderApp('/', createFakeRepositories({ systemStatus: offlineStatus }));
    expect(await screen.findByText(/Verifique sua internet/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  });

  it('servidor acessível exibe status conectado', async () => {
    renderApp('/');
    expect(await screen.findByText('Conectado')).toBeInTheDocument();
  });

  it('sair encerra a sessão e retorna ao login', async () => {
    const user = userEvent.setup();
    const router = renderApp('/', createFakeRepositories({ auth: createFakeAuth(fakeSession) }));

    await user.click(await screen.findByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});
