import { i18n } from '@lingui/core';
import { I18nProvider } from '@lingui/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/react';
import React, { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';

import { setUnauthorizedHandler } from './api/client';
import { AuthProvider, useAuth } from './auth';
import { RouteError } from './components/route-state';
import { ThemeProvider } from './components/theme-provider';

import './globals.css';
import { Toaster } from './components/ui/sonner';
import { activateLocaleSync, loadCatalog } from './i18n';
import { redactUrl } from './lib/analytics';
import { createQueryClient } from './lib/query-client';
// Import the generated route tree
import { routeTree } from './routeTree.gen';

const initialLocale = localStorage.getItem('locale') ?? 'en';
const isLocaleReadySync = activateLocaleSync(initialLocale);
const initialCatalogPromise = isLocaleReadySync
  ? null
  : loadCatalog(initialLocale);

const queryClient = createQueryClient();

const router = createRouter({
  routeTree,
  // Warm a route's loader when a link is hovered or focused, so the common case
  // is that the data has landed by the time the click does.
  defaultPreload: 'intent',
  // Query owns the caching (staleTime above); without this the router would
  // re-run loaders it has just preloaded moments earlier.
  defaultPreloadStaleTime: 0,
  // A failed page shows in its place, inside the sidebar and header
  defaultErrorComponent: RouteError,
  context: {
    // auth will initially be undefined
    // We'll be passing down the auth state from within a React component
    auth: undefined!,
    queryClient
  }
});

// Register the router instance for type safety
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

// Render the app
function InnerApp() {
  const auth = useAuth();
  const logout = auth.logout;

  React.useEffect(() => {
    const handler = () => {
      // A wrong password on the sign-in pages is a 401 too, not an expired session
      if (router.state.location.pathname.startsWith('/auth/')) return;
      void logout()
        .catch((error) => {
          console.error('Auto logout failed', error);
        })
        .finally(() => {
          void router.navigate({
            to: '/auth/login',
            search: {
              redirect: router.state.location.href
            }
          });
        });
    };

    setUnauthorizedHandler(handler);

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [logout]);

  return <RouterProvider router={router} context={{ auth, queryClient }} />;
}

function App() {
  const [ready, setReady] = React.useState(isLocaleReadySync);

  React.useEffect(() => {
    if (!initialCatalogPromise) return;
    void initialCatalogPromise.finally(() => setReady(true));
  }, []);

  if (!ready) return null;

  return (
    <I18nProvider i18n={i18n}>
      <ThemeProvider defaultTheme="system" storageKey="tanstack.theme">
        <AuthProvider>
          <InnerApp />
        </AuthProvider>
        <Toaster />
      </ThemeProvider>
    </I18nProvider>
  );
}

const redactEvent = (event: BeforeSendEvent) => ({
  ...event,
  url: redactUrl(event.url)
});

const rootElement = document.getElementById('root')!;
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement);

  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
        {import.meta.env.DEV && (
          <ReactQueryDevtools
            initialIsOpen={false}
            buttonPosition="bottom-left"
          />
        )}
      </QueryClientProvider>
      {import.meta.env.PROD && <Analytics beforeSend={redactEvent} />}
    </StrictMode>
  );
}
