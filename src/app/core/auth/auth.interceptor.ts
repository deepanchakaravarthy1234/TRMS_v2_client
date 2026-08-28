import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthService, SKIP_AUTH } from './auth.service';
import { TokenStorage } from './token-storage.service';

/**
 * Attaches the bearer token, and recovers once from an expired one.
 *
 * <p>Runs before {@code errorInterceptor} so it sees the raw {@link HttpErrorResponse} and can act
 * on a 401 before it is converted into an `ApiFailure`.
 *
 * <p>Legacy TRMS needed none of this: authentication rode on a `JSESSIONID` cookie the browser
 * attached automatically, and an expired session produced a redirect to a login page rather than a
 * 401.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // Login, refresh and logout carry their own credentials. Attaching a bearer to them — or
  // retrying them on 401 — would cause infinite recursion.
  if (req.context.get(SKIP_AUTH)) {
    return next(req);
  }

  const tokens = inject(TokenStorage);
  const auth = inject(AuthService);

  const withToken = (request: HttpRequest<unknown>, token: string | null) =>
    token
      ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : request;

  return next(withToken(req, tokens.accessToken())).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }

      // 401 with no refresh token means there is nothing to recover from — the user is simply
      // not signed in. Propagate so the guard sends them to the login screen.
      if (!tokens.getRefreshToken()) {
        return throwError(() => error);
      }

      // Refresh once, then replay the original request with the new token. AuthService
      // de-duplicates concurrent refreshes, so a burst of 401s triggers exactly one call.
      return auth.refreshAccessToken().pipe(
        switchMap((newToken) => next(withToken(req, newToken))),
        catchError(() => throwError(() => error)), // refresh failed: surface the original 401
      );
    }),
  );
};
