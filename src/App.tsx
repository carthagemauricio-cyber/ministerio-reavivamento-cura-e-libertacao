/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { RouterProvider, useRouter } from './context/RouterContext';
import { SiteDataProvider } from './context/SiteDataContext';
import { EntryGatewayPage } from './pages/EntryGatewayPage';
import { MemberAreaPage } from './pages/MemberAreaPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

function AppRoutes() {
  const { route, navigate } = useRouter();
  const { user, authReady, redirectReturnRoute, clearRedirectReturnRoute } = useAuth();

  useEffect(() => {
    if (authReady && user && redirectReturnRoute) {
      if (route !== redirectReturnRoute) {
        navigate(redirectReturnRoute);
      }
      clearRedirectReturnRoute();
    }
  }, [authReady, user, redirectReturnRoute, route, navigate, clearRedirectReturnRoute]);

  if (route === '/admin') {
    return <AdminDashboardPage />;
  }

  if (route === '/area-dos-membros') {
    return <MemberAreaPage />;
  }

  if (route === '/privacidade') {
    return <PrivacyPage />;
  }

  return <EntryGatewayPage />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <SiteDataProvider>
            <ToastProvider>
              <RouterProvider>
                <AppRoutes />
              </RouterProvider>
            </ToastProvider>
          </SiteDataProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
