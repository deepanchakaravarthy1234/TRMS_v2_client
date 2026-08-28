import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

import { ApiFailure } from './api.models';

const NETWORK_ERROR_MESSAGE = 'Unable to reach the server. Check your connection and try again.';
const UNEXPECTED_ERROR_MESSAGE = 'An unexpected error occurred.';

/**
 * Normalises every HTTP failure into an {@link ApiFailure}, absorbing safeenBT's inconsistent error
 * bodies — see {@link ApiFailure} for the specific shapes this handles.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      // status 0: the request never reached a server — offline, DNS, CORS, or the gateway
      // itself is down. Distinct from a real server-side failure.
      if (error.status === 0) {
        return throwError(() => new ApiFailure(0, NETWORK_ERROR_MESSAGE));
      }

      return throwError(() => new ApiFailure(error.status, extractMessage(error)));
    }),
  );

function extractMessage(error: HttpErrorResponse): string {
  const body: unknown = error.error;

  // Map.of("message", "...") on the Java side → { message: "..." } here.
  if (body && typeof body === 'object' && typeof (body as { message?: unknown }).message === 'string') {
    return (body as { message: string }).message;
  }

  // ResponseEntity.badRequest().body("Missing access token") → a bare string body, not JSON.
  if (typeof body === 'string' && body.trim().length > 0) {
    return body;
  }

  return UNEXPECTED_ERROR_MESSAGE;
}
