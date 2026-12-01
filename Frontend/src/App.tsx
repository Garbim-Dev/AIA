import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { AccountPage } from './pages/AccountPage';
import { UsersPage } from './pages/UsersPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CurricularUnitsPage } from './pages/CurricularUnitsPage';
import { LearningSituationsPage } from './pages/LearningSituationsPage';
import { LearningSituationDetailPage } from './pages/LearningSituationDetailPage';
import { BatchesPage } from './pages/BatchesPage';

function PrivateRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 text-sm">
        Carregando sessão...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <DashboardPage />
              </PrivateRoute>
            }
          />
          <Route path="/usuarios" element={<UsersPage />} />
          <Route path="/conta" element={<AccountPage />} />
          <Route
            path="/unidades"
            element={
              <PrivateRoute>
                <CurricularUnitsPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/situacoes"
            element={
              <PrivateRoute>
                <LearningSituationsPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/situacoes/:id"
            element={
              <PrivateRoute>
                <LearningSituationDetailPage />
              </PrivateRoute>
            }
          />
          <Route
            path="/lotes"
            element={
              <PrivateRoute>
                <BatchesPage />
              </PrivateRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}