import { InjectionToken } from '@angular/core';

import { environment } from '../../../environments/environment';

/**
 * Base URL of the safeenBT API gateway.
 *
 * <p>Sourced from environment configuration (`src/environments/`), swapped per build via
 * `angular.json`'s `fileReplacements` — never hardcoded in application code. See
 * `D:\Migration\safeenBT\gateway-service` for the gateway itself: it routes
 * `/api/v1/auth/**` to `jwtauth-service` and everything else to the matching business service.
 */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});
