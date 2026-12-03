import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { isFirebaseConfigured } from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ConfigMissingScreen } from './components/ConfigMissingScreen';
import { OfflineBanner } from './components/OfflineBanner';
import { ToastContainer } from './components/ui/ToastContainer';
import { ToastProvider } from './hooks/useToast';
import { AuthProvider } from './features/auth/AuthContext';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { LoginPage } from './features/auth/LoginPage';
import { DisabledAccountPage } from './features/auth/DisabledAccountPage';
import { NotesDashboardPage } from './features/notes/NotesDashboardPage';

const AdminDashboardPage = lazy(() => import('./features/admin/AdminDashboardPage'));

function PageLoader() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-bg text-fg"
      aria-busy="true"
      aria-label="Đang tải trang"
    >
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

export function App() {
  if (!isFirebaseConfigured) {
    return <ConfigMissingScreen />;
  }

  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <OfflineBanner />
          <HashRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/disabled" element={<DisabledAccountPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <NotesDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/note/:noteId"
                element={
                  <ProtectedRoute>
                    <NotesDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requireAdmin>
                    <Suspense fallback={<PageLoader />}>
                      <AdminDashboardPage />
                    </Suspense>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </HashRouter>
          <ToastContainer />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
