import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guard';

/**
 * Application routes.
 *
 * <p>Flow: Login → jwtauth-service → token validation → authenticated state → Dashboard.
 * `guestGuard` keeps a signed-in user off the login screen; `authGuard` keeps an anonymous one out
 * of everything else and sends them there instead.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./modules/auth/login/login').then((m) => m.Login),
    title: 'Sign in · TRMS',
  },
  {
    // The backend hardcodes this path: both SamlAuthenticationSuccessHandler and
    // …FailureHandler redirect to `{uiBaseUrl}/sign-in?error=…`. It renders the same
    // login screen, which reads the error code and shows the matching message.
    path: 'sign-in',
    canActivate: [guestGuard],
    loadComponent: () => import('./modules/auth/login/login').then((m) => m.Login),
    title: 'Sign in · TRMS',
  },
  {
    // Also fixed by the backend: SamlAuthenticationSuccessHandler redirects here with the
    // tokens in the URL fragment. No guard — the user is not authenticated on arrival and
    // is not being asked to authenticate here; this only consumes what SSO just produced.
    path: 'auth/saml/callback',
    loadComponent: () =>
      import('./modules/auth/saml-callback/saml-callback').then((m) => m.SamlCallback),
    title: 'Signing in · TRMS',
  },
  {
    // GoogleOAuth2SuccessHandler redirects here the same way, same reasoning: no guard,
    // fragment-only tokens.
    path: 'auth/oauth2/callback',
    loadComponent: () =>
      import('./modules/auth/oauth2-callback/oauth2-callback').then((m) => m.Oauth2Callback),
    title: 'Signing in · TRMS',
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        loadComponent: () => import('./modules/dashboard/dashboard').then((m) => m.Dashboard),
        title: 'Dashboard · TRMS',
      },
      {
        path: 'master',
        loadChildren: () => import('./modules/master/master.routes').then((m) => m.MASTER_ROUTES),
      },

      // Further business modules mount here as they are migrated.
    ],
  },
  { path: '**', redirectTo: '' },
];
