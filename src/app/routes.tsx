import type { RouteObject } from "react-router";
import { AppLayout } from "@/layouts/AppLayout/AppLayout";
import { AuthLayout } from "@/layouts/AuthLayout/AuthLayout";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { AboutBetaPage } from "@/features/beta/AboutBetaPage";
import { AgendaPage } from '@/features/agenda/pages/AgendaPage';
import { EventDetailPage } from '@/features/agenda/pages/EventDetailPage';
import { EditEventPage, NewEventPage } from '@/features/agenda/pages/EventFormPage';
import { FirstAccessPage } from "@/features/onboarding/pages/FirstAccessPage";
import { SettingsPage } from "@/features/settings/pages/SettingsPage";
import { ModulePlaceholderPage } from "@/features/system/pages/ModulePlaceholderPage";
import { NotFoundPage } from "@/features/system/pages/NotFoundPage";
import { RouteErrorPage } from "@/features/system/pages/RouteErrorPage";
import { PublicOnlyRoute } from "./guards/PublicOnlyRoute";
import { RequireAuth } from "./guards/RequireAuth";
import { RequireOnboarded } from "./guards/RequireOnboarded";
import { paths } from "./paths";

/**
 * Árvore de rotas. Exportada separadamente do roteador para permitir testes
 * com `createMemoryRouter`. Quando os módulos forem implementados, cada
 * placeholder é trocado pela rota da feature (preferencialmente com `lazy`).
 */
export const appRoutes: RouteObject[] = [
  {
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <PublicOnlyRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [{ path: paths.login, element: <LoginPage /> }],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            // Primeiro acesso: aviso do Beta + troca da senha provisória.
            element: <AuthLayout />,
            children: [
              { path: paths.firstAccess, element: <FirstAccessPage /> },
            ],
          },
          {
            element: <RequireOnboarded />,
            children: [
              {
                element: <AppLayout />,
                children: [
                  { index: true, element: <DashboardPage /> },
                  { path: paths.agenda, element: <AgendaPage /> },
                  { path: paths.agendaNew, element: <NewEventPage /> },
                  { path: '/agenda/:eventId', element: <EventDetailPage /> },
                  { path: '/agenda/:eventId/editar', element: <EditEventPage /> },
                  {
                    path: paths.finance,
                    element: <ModulePlaceholderPage moduleId="finance" />,
                  },
                  {
                    path: paths.shopping,
                    element: <ModulePlaceholderPage moduleId="shopping" />,
                  },
                  {
                    path: paths.health,
                    element: <ModulePlaceholderPage moduleId="health" />,
                  },
                  {
                    path: paths.notifications,
                    element: <ModulePlaceholderPage moduleId="notifications" />,
                  },
                  {
                    path: paths.feedback,
                    element: <ModulePlaceholderPage moduleId="feedback" />,
                  },
                  { path: paths.settings, element: <SettingsPage /> },
                  { path: paths.aboutBeta, element: <AboutBetaPage /> },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
