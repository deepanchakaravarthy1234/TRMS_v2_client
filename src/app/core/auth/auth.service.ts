import { HttpClient, HttpContext, HttpContextToken, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';

import { WINDOW_LOCATION } from '../browser/window-location.token';
import { API_BASE_URL } from '../config/api.config';
import {
  CurrentUser,
  JwtLoginResponse,
  LoginRequest,
  MfaVerifyRequest,
  RefreshTokenResponse,
  SamlUserPayload,
  samlUserToCurrentUser,
  toCurrentUser,
} from './auth.models';
import { TokenStorage } from './token-storage.service';

/**
 * Marks a request that must NOT have a bearer token attached, and must not trigger a
 * refresh-and-retry on 401.
 *
 * <p>Without this, a 401 from `/refresh-token` itself would make the interceptor call
 * `refreshAccessToken()` again, forever.
 */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);

export function skipAuthContext(): HttpContext {
  return new HttpContext().set(SKIP_AUTH, true);
}

export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous';

/**
 * Second step of a login for an account with MFA enabled.
 *
 * <p>`POST /login` for such an account returns `mfaRequired: true` plus a short-lived `mfaToken`
 * instead of real tokens; the session only exists once `POST /mfa-verify` succeeds with that token
 * and a TOTP code. See {@code AuthController.login} / `.mfaVerify` in jwtauth-service.
 */
export interface MfaChallenge {
  readonly mfaToken: string;
}

/**
 * Authentication state and the operations that change it, integrated directly against
 * `jwtauth-service` (via the safeenBT gateway) — see `D:\Migration\safeenBT\jwtauth-service`.
 *
 * <p>Endpoints used, all confirmed by reading the actual controllers rather than assumed:
 *  - `POST /api/v1/auth/authentication/login` — public, returns {@link JwtLoginResponse}
 *  - `POST /api/v1/auth/authentication/mfa-verify` — public, completes an MFA challenge
 *  - `POST /api/v1/auth/authentication/refresh-token` — public, returns `{accessToken, refreshToken}`
 *  - `POST /api/v1/auth/resource/logout` — bearer-protected, revokes the token server-side
 *  - `POST /api/v1/auth/resource/getLoggedInUserDetail` — bearer-protected, current-user lookup
 *
 * <p>No tenant concept: unlike the earlier draft of this frontend, safeenBT is a single shared
 * database keyed by `companyCode`, not database-per-tenant, so no tenant id appears in any of these
 * paths.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly tokens = inject(TokenStorage);
  /** Injected rather than using `window.location` directly — see the token for why. */
  private readonly location = inject(WINDOW_LOCATION);

  private readonly userSignal = signal<CurrentUser | null>(null);
  private readonly statusSignal = signal<AuthStatus>('unknown');

  /**
   * In-flight refresh, shared by every caller.
   *
   * <p>When an access token expires, several queued requests can fail with 401 at once. Without
   * this, each would start its own refresh call. The refresh endpoint itself is idempotent enough to
   * tolerate that here (it does not single-use-rotate on the same request the way some designs do),
   * but issuing N redundant calls for one expiry is still wasteful and racy against
   * `TokenStorage.clear()` if one of them fails. One shared call avoids both problems.
   */
  private refreshInFlight: Observable<string> | null = null;

  readonly user = this.userSignal.asReadonly();
  readonly status = this.statusSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.statusSignal() === 'authenticated');

  private authUrl(path: string): string {
    return `${this.baseUrl}/api/v1/auth/authentication${path}`;
  }

  private resourceUrl(path: string): string {
    return `${this.baseUrl}/api/v1/auth/resource${path}`;
  }

  /**
   * @returns the signed-in user, or an {@link MfaChallenge} when the account requires a second
   *          factor — the caller must then present a code and call {@link verifyMfa}.
   */
  login(request: LoginRequest): Observable<CurrentUser | MfaChallenge> {
    return this.http
      .post<JwtLoginResponse>(this.authUrl('/login'), request, { context: skipAuthContext() })
      .pipe(
        map((response) => {
          if (response.mfaRequired) {
            if (!response.mfaToken) {
              // Contradicts the backend's own contract (AuthController always sets mfaToken
              // when mfaRequired is true) — fail loudly rather than silently stalling the flow.
              throw new Error('Server signalled MFA is required but did not supply a challenge.');
            }
            return { mfaToken: response.mfaToken } satisfies MfaChallenge;
          }
          this.applySession(response);
          return toCurrentUser(response);
        }),
      );
  }

  /** Completes an {@link MfaChallenge} with the code from the user's authenticator app. */
  verifyMfa(request: MfaVerifyRequest): Observable<CurrentUser> {
    return this.http
      .post<JwtLoginResponse>(this.authUrl('/mfa-verify'), request, { context: skipAuthContext() })
      .pipe(
        tap((response) => this.applySession(response)),
        map((response) => toCurrentUser(response)),
      );
  }

  /**
   * Starts federated sign-in by leaving the SPA for the identity provider.
   *
   * <p>For Microsoft this is `GET {gateway}/saml2/authenticate/azure` — `azure` being the
   * registration id in `SamlRelyingPartyConfig.REGISTRATION_ID`. The gateway routes `/saml2/**`
   * straight to jwtauth-service without the auth filter, since there is no JWT yet at this point.
   *
   * <p>Nothing is passed from here; the backend decides where the user returns to. On success it
   * redirects to `{uiBaseUrl}/auth/saml/callback` with tokens in the URL fragment, on failure to
   * `{uiBaseUrl}/sign-in?error=…`. Both are real routes in this app.
   *
   * @param startPath gateway path for the chosen provider, from {@code SSO_PROVIDERS}
   */
  beginSsoLogin(startPath: string): void {
    this.location.assign(`${this.baseUrl}${startPath}`);
  }

  /**
   * Completes SAML sign-in from the callback fragment.
   *
   * <p>The backend puts the tokens in the URL *fragment* rather than the query string precisely so
   * they never reach server access logs or `Referer` headers — so this reads
   * `window.location.hash`, and the callback component clears it immediately afterwards so the
   * credentials do not linger in browser history.
   *
   * @param fragment the raw hash, with or without its leading `#`
   * @returns the signed-in user
   * @throws if the fragment is missing either token or carries an unreadable user payload
   */
  completeSamlLogin(fragment: string): CurrentUser {
    return this.completeFederatedLogin(fragment, 'Single sign-on');
  }

  /**
   * Completes Google OAuth2 sign-in from the callback fragment.
   *
   * <p>`GoogleOAuth2SuccessHandler` redirects here the same way `SamlAuthenticationSuccessHandler`
   * does — same fragment shape (`#access=…&refresh=…&user=…`), same reasoning for using the
   * fragment rather than the query string. Its `user=` payload is a subset of {@link SamlUserPayload}
   * (no `port`/`agent`/`avatar` — a Google-provisioned account isn't necessarily linked to an
   * employee record with those), but every field {@link samlUserToCurrentUser} actually reads is
   * present, so the same type and mapper apply without needing a parallel one.
   *
   * @param fragment the raw hash, with or without its leading `#`
   * @returns the signed-in user
   * @throws if the fragment is missing either token or carries an unreadable user payload
   */
  completeOAuth2Login(fragment: string): CurrentUser {
    return this.completeFederatedLogin(fragment, 'Google sign-in');
  }

  private completeFederatedLogin(fragment: string, providerLabel: string): CurrentUser {
    const params = new URLSearchParams(fragment.replace(/^#/, ''));

    const accessToken = params.get('access');
    const refreshToken = params.get('refresh');
    const encodedUser = params.get('user');

    if (!accessToken || !refreshToken || !encodedUser) {
      throw new Error(`${providerLabel} did not return a complete session.`);
    }

    const payload = decodeBase64UrlJson<SamlUserPayload>(encodedUser);
    if (!payload) {
      throw new Error(`${providerLabel} returned a profile that could not be read.`);
    }

    this.tokens.setAccessToken(accessToken);
    this.tokens.setRefreshToken(refreshToken);
    this.userSignal.set(samlUserToCurrentUser(payload));
    this.statusSignal.set('authenticated');

    return samlUserToCurrentUser(payload);
  }

  /**
   * Exchanges the stored refresh token for a new access token.
   *
   * <p>Unlike `/login`, this endpoint returns only `{accessToken, refreshToken}` — no user profile —
   * so the signed-in user's identity is left untouched; only the tokens are replaced.
   */
  refreshAccessToken(): Observable<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const refreshToken = this.tokens.getRefreshToken();
    if (!refreshToken) {
      this.clearSession();
      return throwError(() => new Error('No refresh token available.'));
    }

    this.refreshInFlight = this.http
      .post<RefreshTokenResponse>(
        this.authUrl('/refresh-token'),
        { refreshToken },
        { context: skipAuthContext() },
      )
      .pipe(
        tap((response) => {
          this.tokens.setAccessToken(response.accessToken);
          this.tokens.setRefreshToken(response.refreshToken);
          this.statusSignal.set('authenticated');
        }),
        map((response) => response.accessToken),
        catchError((error: unknown) => {
          // The refresh token is expired, revoked, or was already spent by a logout. There is
          // no recovery except a fresh login.
          this.clearSession();
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );

    this.refreshInFlight.subscribe({
      next: () => (this.refreshInFlight = null),
      error: () => (this.refreshInFlight = null),
    });

    return this.refreshInFlight;
  }

  /**
   * Re-establishes a session on application start.
   *
   * <p>The access token lives in memory only, so a page reload always lands here. Refreshing alone
   * only proves the refresh token is still valid — the user's profile is fetched separately via
   * {@link loadCurrentUser} (chained with `switchMap`) so a reload shows the same identity it did
   * before. Resolves to `false` rather than erroring when there is nothing to restore or either step
   * fails — a first-time visitor, or an expired session, is not an error condition.
   */
  restoreSession(): Observable<boolean> {
    if (!this.tokens.getRefreshToken()) {
      this.statusSignal.set('anonymous');
      return of(false);
    }

    return this.refreshAccessToken().pipe(
      switchMap(() => this.loadCurrentUser()),
      map(() => true),
      catchError(() => {
        this.statusSignal.set('anonymous');
        return of(false);
      }),
    );
  }

  /**
   * Ends the session.
   *
   * <p>`POST /resource/logout` requires the access token in the `Authorization` header (checked
   * manually in `ResourceAccessController`, not by Spring Security) and revokes it server-side. Local
   * state is cleared regardless of whether that call succeeds — a user who clicks "Sign out" must end
   * up signed out even if the network is down.
   */
  logout(): Observable<void> {
    const accessToken = this.tokens.accessToken();

    // Sets the header explicitly rather than relying on authInterceptor: this method already
    // has the token in hand (it needs it for the `accessToken ? ... : ...` branch below), and
    // making the request self-contained means it behaves identically regardless of whichever
    // interceptors are wired in a given bootstrap — including in a unit test with none at all.
    const request: Observable<unknown> = accessToken
      ? this.http.post(this.resourceUrl('/logout'), {}, {
          headers: new HttpHeaders({ Authorization: `Bearer ${accessToken}` }),
          context: skipAuthContext(),
        })
      : of(null);

    return request.pipe(
      catchError(() => of(null)),
      tap(() => this.clearSession()),
      map(() => undefined),
    );
  }

  /**
   * Fetches the current user's profile via `/resource/getLoggedInUserDetail`.
   *
   * <p>Called after a successful {@link restoreSession} so a reloaded page shows the same identity
   * it did before the reload — `refreshAccessToken` alone only proves the session is still valid, it
   * does not return a profile.
   */
  loadCurrentUser(): Observable<CurrentUser> {
    return this.http.post<JwtLoginResponse>(this.resourceUrl('/getLoggedInUserDetail'), {}).pipe(
      map((response) => toCurrentUser(response)),
      tap((user) => this.userSignal.set(user)),
    );
  }

  private applySession(response: JwtLoginResponse): void {
    const accessToken = response.accessToken ?? response.token;
    if (!accessToken || !response.refreshToken) {
      throw new Error('Server did not return usable tokens.');
    }
    this.tokens.setAccessToken(accessToken);
    this.tokens.setRefreshToken(response.refreshToken);
    this.userSignal.set(toCurrentUser(response));
    this.statusSignal.set('authenticated');
  }

  private clearSession(): void {
    this.tokens.clear();
    this.userSignal.set(null);
    this.statusSignal.set('anonymous');
  }
}

/**
 * Decodes the base64url JSON blob the SAML handler puts in the callback fragment.
 *
 * <p>base64url, not standard base64: the backend uses `Base64.getUrlEncoder().withoutPadding()`, so
 * `-`/`_` replace `+`/`/` and the trailing `=` is stripped — both have to be restored before
 * `atob`. Returns null rather than throwing so the caller can show one clear message.
 */
function decodeBase64UrlJson<T>(value: string): T | null {
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
