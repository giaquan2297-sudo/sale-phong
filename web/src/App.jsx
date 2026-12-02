import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { AuthProvider } from './context/AuthContext';
import Layout from './components/Layout';
import AdminRoute from './components/AdminRoute';
import AuthenticatedRoute from './components/AuthenticatedRoute';
import InventoryPage from './pages/InventoryPage';

const LandlordsPage = lazy(() => import('./pages/LandlordsPage'));
const CustomersPage = lazy(() => import('./pages/CustomersPage'));
const MapPage = lazy(() => import('./pages/MapPage'));
const CommissionsPage = lazy(() => import('./pages/CommissionsPage'));
const SheetsPage = lazy(() => import('./pages/SheetsPage'));
const StoragePage = lazy(() => import('./pages/StoragePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PublicCartPage = lazy(() => import('./pages/PublicCartPage'));
const LeadCapturePage = lazy(() => import('./pages/LeadCapturePage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function PageLoader() {
  return (
    <div className="p-8 text-center text-sm text-slate-500">Đang tải trang...</div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <BrowserRouter>
              <ErrorBoundary>
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    <Route path="/share/:slug" element={<PublicCartPage />} />
                    <Route path="/nhu-cau" element={<LeadCapturePage />} />
                    <Route path="/dang-ky-tim-phong" element={<LeadCapturePage />} />
                    <Route element={<Layout />}>
                      <Route path="/" element={<InventoryPage />} />
                      <Route path="/map" element={<MapPage />} />
                      <Route
                        path="/customers"
                        element={
                          <AuthenticatedRoute>
                            <CustomersPage />
                          </AuthenticatedRoute>
                        }
                      />
                      <Route
                        path="/landlords"
                        element={
                          <AdminRoute>
                            <LandlordsPage />
                          </AdminRoute>
                        }
                      />
                      <Route
                        path="/commissions"
                        element={
                          <AdminRoute>
                            <CommissionsPage />
                          </AdminRoute>
                        }
                      />
                      <Route
                        path="/sheets"
                        element={
                          <AdminRoute>
                            <SheetsPage />
                          </AdminRoute>
                        }
                      />
                      <Route
                        path="/storage"
                        element={
                          <AdminRoute>
                            <StoragePage />
                          </AdminRoute>
                        }
                      />
                      <Route
                        path="/settings"
                        element={
                          <AdminRoute>
                            <SettingsPage />
                          </AdminRoute>
                        }
                      />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Route>
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </BrowserRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
