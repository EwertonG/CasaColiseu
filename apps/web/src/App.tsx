import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, RouterProvider, type RouteObject } from 'react-router';
import { LoginPage } from './modules/auth/LoginPage';
import { RequireAdmin, RequireAuth } from './modules/auth/RotasProtegidas';
import { InicioPage } from './modules/inicio/InicioPage';
import { MaquinaPage } from './modules/maquina/MaquinaPage';
import { MoradoresPage } from './modules/moradores/MoradoresPage';
import { ContasPage } from './modules/contas/ContasPage';
import { FechamentoPage } from './modules/contas/FechamentoPage';
import { TarefasPage } from './modules/tarefas/TarefasPage';
import { ComprasPage } from './modules/compras/ComprasPage';
import { DocumentosPage } from './modules/documentos/DocumentosPage';
import { EmBreve } from './pages/EmBreve';
import { AppLayout } from './components/layout/AppLayout';

const Vitrine = import.meta.env.DEV
  ? lazy(() => import('./pages/Vitrine').then((m) => ({ default: m.Vitrine })))
  : null;

const rotas: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/inicio', element: <InicioPage /> },
          { path: '/contas', element: <ContasPage /> },
          { path: '/contas/:ano/:mes', element: <FechamentoPage /> },
          { path: '/maquina', element: <MaquinaPage /> },
          { path: '/tarefas', element: <TarefasPage /> },
          { path: '/compras', element: <ComprasPage /> },
          { path: '/documentos', element: <EmBreve titulo="Documentos" /> },
          { path: '/compras', element: <EmBreve titulo="Compras da casa" /> },
          { path: '/documentos', element: <DocumentosPage /> },
          {
            element: <RequireAdmin />,
            children: [{ path: '/moradores', element: <MoradoresPage /> }],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/inicio" replace /> },
];

if (Vitrine) {
  rotas.unshift({
    path: '/ui',
    element: (
      <Suspense>
        <Vitrine />
      </Suspense>
    ),
  });
}

const router = createBrowserRouter(rotas);

export function App() {
  return <RouterProvider router={router} />;
}
