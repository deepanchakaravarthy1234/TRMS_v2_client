import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZoneChangeDetection,
} from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { authInterceptor } from './core/auth/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';

/**
 * Application providers.
 *
 * <p>Replaces the legacy `angular.module('neuboard', [ …32 modules… ])` declaration in
 * `webapp/js/app.js`, which loaded every third-party module the whole application might ever need on
 * every page.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),

    // Interceptor order is significant. authInterceptor runs first so it sees the raw
    // HttpErrorResponse and can refresh-and-retry a 401; errorInterceptor then converts
    // whatever survives into an ApiFailure. Reversing them would hand authInterceptor an
    // already-wrapped error and break the retry.
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
  ],
};
