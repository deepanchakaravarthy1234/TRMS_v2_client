import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { AuthService } from './auth.service';

/**
 * Blocks a route unless the caller is signed in.
 *
 * <p>On a cold load the access token is gone (it lives in memory only), so this first attempts a
 * silent session restore from the refresh token before deciding. Without that, a bookmarked deep
 * link would always bounce to the login screen even for a user with a valid session.
 *
 * <p>This is a usability guard, not a security control — the server enforces authorisation on every
 * request. Legacy TRMS inverted that: rights were checked only to hide buttons, and the endpoints
 * themselves were reachable by any authenticated session.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  const redirectToLogin = () =>
    router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

  if (auth.isAuthenticated()) {
    return true;
  }

  if (auth.status() === 'anonymous') {
    return redirectToLogin();
  }

  // status === 'unknown': first navigation of a cold load.
  return auth.restoreSession().pipe(
    map((restored) => (restored ? true : redirectToLogin())),
  );
};

/**
 * Keeps a signed-in user off the login screen.
 *
 * <p>Without this, navigating back to `/login` after signing in shows an empty form that would
 * silently replace a perfectly good session.
 */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.isAuthenticated()) {
    return router.createUrlTree(['/']);
  }

  if (auth.status() === 'anonymous') {
    return true;
  }

  return auth.restoreSession().pipe(
    map((restored) => (restored ? router.createUrlTree(['/']) : true)),
  );
};
