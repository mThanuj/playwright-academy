import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout.tsx';
import { CurriculumPage } from './pages/CurriculumPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { extraRoutes } from './pages/PlaceholderRoutes.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'curriculum', element: <CurriculumPage /> },
      { path: 'settings', element: <SettingsPage /> },
      ...extraRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
