import { RenderMode, ServerRoute } from '@angular/ssr';

// Static GitHub Pages build: swapped in for app.routes.server.ts, so every route is prerendered
export const serverRoutes: ServerRoute[] = [
  // Menu is baked in from the bundled fallback because the API is absent at build time
  {
    path: 'menu',
    renderMode: RenderMode.Prerender,
  },
  // Reservations depend on the guest's clock, so the browser still renders it
  {
    path: 'reservations',
    renderMode: RenderMode.Client,
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender,
  },
];
