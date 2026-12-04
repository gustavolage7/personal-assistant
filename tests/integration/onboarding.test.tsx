import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/providers/AppProviders';
import { appRoutes } from '@/app/routes';
import type { Repositories } from '@/data/contracts';
import {
  createFakeAccount,
  createFakeAuth,
  createFakeServer,
  FAKE_PASSWORD,
  fakeSession,
  makeProfile,
  onlineStatus,
  type FakeServer,
} from '../support/fakeRepositories';
import { createFakeAgenda } from '../support/fakeAgenda';
import { createFakeNotifications } from '../support/fakeNotifications';

function setup(path: string, server: FakeServer, session = fakeSession as typeof fakeSession | null) {
  const auth = createFakeAuth(session, server);
  const repositories: Repositories = {
    auth,
    account: createFakeAccount(server),
    agenda: createFakeAgenda(fakeSession.userId),
    notifications: createFakeNotifications(),
    systemStatus: onlineStatus,
  };
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <AppProviders repositories={repositories} queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { router, auth };
}

const NEW_PASSWORD = 'NovaSenhaFicticia2026';

describe('login', () => {
  it('credenciais inválidas exibem mensagem genérica, sem revelar se a conta existe', async () => {
    const user = userEvent.setup();
    setup('/login', createFakeServer(), null);

    await user.type(await screen.findByLabelText(/E-mail/), 'nao.existe@exemplo.test');
    await user.type(screen.getByLabelText(/^Senha/), 'qualquer-coisa');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  });

  it('valida campos antes de chamar o servidor', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    setup('/login', server, null);

    await user.click(await screen.findByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('Informe o e-mail.')).toBeInTheDocument();
    expect(screen.getByText('Informe a senha.')).toBeInTheDocument();
    expect(server.calls).not.toContain('signIn');
  });

  it('mostrar/ocultar senha alterna o tipo do campo', async () => {
    const user = userEvent.setup();
    setup('/login', createFakeServer(), null);
    const input = await screen.findByLabelText(/^Senha/);
    expect(input).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /Mostrar/ }));
    expect(input).toHaveAttribute('type', 'text');
  });

  it('bloqueia novas tentativas após falhas repetidas', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    setup('/login', server, null);

    await user.type(await screen.findByLabelText(/E-mail/), fakeSession.email!);
    const password = screen.getByLabelText(/^Senha/);
    for (let i = 0; i < 5; i++) {
      await user.clear(password);
      await user.type(password, `errada-${i}`);
      await user.click(screen.getByRole('button', { name: 'Entrar' }));
      await waitFor(() => expect(server.calls.filter((c) => c === 'signIn')).toHaveLength(i + 1));
    }
    expect(await screen.findByText(/Muitas tentativas sem sucesso/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
  });

  it('login válido de conta pronta leva à página que a pessoa tentava abrir', async () => {
    const user = userEvent.setup();
    const { router } = setup('/configuracoes', createFakeServer(), null);

    await user.type(await screen.findByLabelText(/E-mail/), fakeSession.email!);
    await user.type(screen.getByLabelText(/^Senha/), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Configurações' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/configuracoes');
  });
});

describe('primeiro acesso', () => {
  it('link direto para um módulo não burla o gate', async () => {
    const server = createFakeServer({
      profile: makeProfile({ mustChangePassword: true, betaNoticeVersionAccepted: null }),
    });
    const { router } = setup('/financeiro', server);

    expect(await screen.findByRole('heading', { name: 'Bem-vindo ao Beta' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/primeiro-acesso');
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument();
  });

  it('fluxo completo: aviso com ciência explícita → troca de senha → app liberado', async () => {
    const user = userEvent.setup();
    const server = createFakeServer({
      profile: makeProfile({ mustChangePassword: true, betaNoticeVersionAccepted: null }),
    });
    const { router } = setup('/', server);

    // Passo 1: aviso exige a caixa marcada.
    await user.click(await screen.findByRole('button', { name: 'Continuar' }));
    expect(screen.getByText('Marque a caixa para confirmar que leu o aviso.')).toBeInTheDocument();
    expect(server.calls.some((c) => c.startsWith('accept'))).toBe(false);

    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(server.calls).toContain('accept:2026.1');

    // Passo 2: senha.
    expect(await screen.findByRole('heading', { name: 'Defina sua senha' })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Nova senha/), 'curta');
    await user.type(screen.getByLabelText(/^Confirme a nova senha/), 'curta');
    await user.click(screen.getByRole('button', { name: 'Definir senha e entrar' }));
    expect(screen.getByText(/A senha deve ter de 12 a 72 caracteres/)).toBeInTheDocument();
    expect(server.calls).not.toContain('updatePassword');

    await user.clear(screen.getByLabelText(/^Nova senha/));
    await user.clear(screen.getByLabelText(/^Confirme a nova senha/));
    await user.type(screen.getByLabelText(/^Nova senha/), NEW_PASSWORD);
    await user.type(screen.getByLabelText(/^Confirme a nova senha/), NEW_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Definir senha e entrar' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(server.password).toBe(NEW_PASSWORD);
  });

  it('aviso já aceito vai direto para a troca de senha', async () => {
    const server = createFakeServer({ profile: makeProfile({ mustChangePassword: true }) });
    setup('/primeiro-acesso', server);
    expect(await screen.findByRole('heading', { name: 'Defina sua senha' })).toBeInTheDocument();
    expect(screen.getByText('Passo 2 de 2')).toBeInTheDocument();
  });

  it('nova versão do aviso exige novo aceite', async () => {
    const server = createFakeServer({
      notice: { version: '2026.2', text: 'Aviso revisado fictício.', publishedAt: new Date('2026-12-03') },
    });
    setup('/', server);
    expect(await screen.findByText('Aviso revisado fictício.')).toBeInTheDocument();
  });

  it('conta pronta que abre /primeiro-acesso vai para o app', async () => {
    const { router } = setup('/primeiro-acesso', createFakeServer());
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('conta bloqueada não acessa nenhum módulo', async () => {
    setup('/agenda', createFakeServer({ profile: makeProfile({ status: 'blocked' }) }));
    expect(await screen.findByRole('heading', { name: 'Acesso indisponível' })).toBeInTheDocument();
    expect(screen.getByText(/Esta conta está bloqueada/)).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Principal' })).not.toBeInTheDocument();
  });

  it('sessão expirada volta ao login com aviso', async () => {
    const { auth } = setup('/', createFakeServer());
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();

    auth.emit(null); // token expirou/revogado sem clicar em "Sair"

    expect(await screen.findByText(/Sua sessão terminou/)).toBeInTheDocument();
  });
});

describe('configurações', () => {
  it('altera nome e fuso horário do próprio perfil', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    setup('/configuracoes', server);

    const name = await screen.findByLabelText(/Nome de exibição/);
    await user.clear(name);
    await user.type(name, 'Pessoa A Editada');
    await user.selectOptions(screen.getByLabelText('Fuso horário'), 'America/Manaus');
    await user.click(screen.getByRole('button', { name: 'Salvar perfil' }));

    await waitFor(() => expect(server.profile?.displayName).toBe('Pessoa A Editada'));
    expect(server.profile?.timezone).toBe('America/Manaus');
    expect(screen.getByLabelText('Idioma')).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Abrir “Sobre o Beta”' })).toHaveAttribute('href', '/sobre-o-beta');
  });

  it('troca voluntária de senha exige a senha atual correta', async () => {
    const user = userEvent.setup();
    const server = createFakeServer();
    setup('/configuracoes', server);

    await user.type(await screen.findByLabelText(/^Senha atual/), 'senha-errada');
    await user.type(screen.getByLabelText(/^Nova senha/), NEW_PASSWORD);
    await user.type(screen.getByLabelText(/^Confirme a nova senha/), NEW_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));

    expect(await screen.findByText('A senha atual está incorreta.')).toBeInTheDocument();
    expect(server.calls).not.toContain('updatePassword');
    expect(server.password).toBe(FAKE_PASSWORD);

    await user.clear(screen.getByLabelText(/^Senha atual/));
    await user.type(screen.getByLabelText(/^Senha atual/), FAKE_PASSWORD);
    await user.click(screen.getByRole('button', { name: 'Alterar senha' }));

    await waitFor(() => expect(server.password).toBe(NEW_PASSWORD));
  });
});
