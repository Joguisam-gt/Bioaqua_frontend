import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from 'react-router';

import type { Route } from './+types/root';
import { AuthProvider } from './auth/AuthProvider';
import './app.css';
import { createQueryClient } from './queryClient';

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      {/* La sesión solo se recupera al entrar a /admin (ver admin.layout y admin.login). */}
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="p-8">
      <h1 className="text-2xl font-semibold">
        {is404 ? 'Página no encontrada' : 'Algo salió mal'}
      </h1>
      <p>{is404 ? 'La página que buscas no existe.' : 'Ocurrió un error inesperado.'}</p>
    </main>
  );
}
