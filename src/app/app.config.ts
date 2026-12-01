import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { mockReservationsInterceptor } from './core/api/mock-reservations.interceptor';
import { provideInstantScrollTop } from './core/router/scroll-top';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Anchor scrolling lets /menu#<category> fragment links jump to their section; restoration
    // opens new pages at the top and returns Back to where the visitor was
    provideRouter(
      routes,
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled',
      }),
    ),
    provideInstantScrollTop(),
    provideClientHydration(withEventReplay()),
    // Fetch backend for HTTP; hydration's transfer cache reuses server-fetched GETs.
    // The mock answers reservation calls in development and in the static Pages build
    provideHttpClient(withFetch(), withInterceptors([mockReservationsInterceptor])),
  ],
};
