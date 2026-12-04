/** Caminhos das rotas em um único lugar (evita strings soltas). */
export const paths = {
  login: '/login',
  firstAccess: '/primeiro-acesso',
  dashboard: '/',
  agenda: '/agenda',
  agendaNew: '/agenda/novo',
  finance: '/financeiro',
  shopping: '/compras',
  health: '/saude',
  notifications: '/notificacoes',
  feedback: '/feedback',
  settings: '/configuracoes',
  aboutBeta: '/sobre-o-beta',
} as const;

export const agendaEventPath = (id: string) => `/agenda/${id}`;
export const agendaEditPath = (id: string) => `/agenda/${id}/editar`;
