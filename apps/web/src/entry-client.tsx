import { startTransition, StrictMode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { routes } from './routes';
import { initTheme } from './lib/theme';
import { AuthProvider } from './lib/auth';
import './index.css';

// Sync the theme store with localStorage + OS preference before React mounts.
// The pre-hydration script in index.html already set the `.dark` class on
// <html>, so this is just keeping the JS state in sync.
initTheme();

const router = createBrowserRouter(routes);

startTransition(() => {
  hydrateRoot(
    document.getElementById('root')!,
    <StrictMode>
      <HelmetProvider>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </HelmetProvider>
    </StrictMode>,
  );
});
