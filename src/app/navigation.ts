import { paths } from './paths';

export type ModuleId =
  | 'agenda'
  | 'finance'
  | 'shopping'
  | 'health'
  | 'notifications'
  | 'feedback'
  | 'settings';

export interface NavItem {
  id: 'dashboard' | ModuleId;
  to: string;
  label: string;
  /** false = menu aparece como "em preparação" (doc 01: não simular tela funcional). */
  available: boolean;
  /** Etapa do planejamento em que o módulo será entregue. */
  stage?: number;
  description: string;
}

/**
 * Menu principal (doc 01). A Administração não aparece aqui: será exibida
 * somente a superadministradores, com verificação no servidor (Etapa 9).
 */
export const mainNavigation: readonly NavItem[] = [
  {
    id: 'dashboard',
    to: paths.dashboard,
    label: 'Início',
    available: true,
    description: 'Visão geral do Beta.',
  },
  {
    id: 'agenda',
    to: paths.agenda,
    label: 'Agenda',
    available: false,
    stage: 4,
    description: 'Compromissos, requisitos de preparação e lembretes internos.',
  },
  {
    id: 'finance',
    to: paths.finance,
    label: 'Financeiro',
    available: false,
    stage: 5,
    description: 'Receitas, despesas, cartões e contas a pagar.',
  },
  {
    id: 'shopping',
    to: paths.shopping,
    label: 'Compras',
    available: false,
    stage: 6,
    description: 'Listas, produtos, estabelecimentos e histórico de preços.',
  },
  {
    id: 'health',
    to: paths.health,
    label: 'Saúde',
    available: false,
    stage: 7,
    description: 'Consultas, medicamentos simulados e exames (somente dados fictícios).',
  },
  {
    id: 'notifications',
    to: paths.notifications,
    label: 'Notificações',
    available: false,
    stage: 4,
    description: 'Avisos internos do aplicativo, sem e-mail ou push.',
  },
  {
    id: 'feedback',
    to: paths.feedback,
    label: 'Feedback',
    available: false,
    description: 'Envie sugestões, bugs e comportamentos inesperados.',
  },
  {
    id: 'settings',
    to: paths.settings,
    label: 'Configurações',
    available: false,
    stage: 3,
    description: 'Perfil, preferências, grupos e privacidade.',
  },
];

export function getNavItem(id: ModuleId): NavItem {
  const item = mainNavigation.find((entry) => entry.id === id);
  if (!item) throw new Error(`Módulo desconhecido: ${id}`);
  return item;
}
