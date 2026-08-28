import { Injectable, signal } from '@angular/core';

import { decodeJwtExpiry } from './jwt.util';

/**
 * Holds the access and refresh tokens.
 *
 * <h2>Where each token lives, and why</h2>
 *
 * <p><strong>Access token — memory only.</strong> Held in a signal and lost on reload. It is the
 * credential that actually authorises requests, so it is never written anywhere a script can read it
 * later.
 *
 * <p><strong>Refresh token — localStorage.</strong> Persisted so a page refresh does not force a new
 * login. On startup {@code AuthService.restoreSession()} exchanges it for a fresh access token.
 *
 * <h2>Known limitation</h2>
 *
 * <p>localStorage is readable by any JavaScript running on this origin, so a successful XSS can
 * steal the refresh token. The stronger design is an httpOnly, SameSite cookie, which script cannot
 * read at all — but that requires the auth service to set cookies rather than return tokens in the
 * response body, plus CSRF protection for cookie-borne auth.
 *
 * <p>This is a deliberate, reversible choice: swapping to cookies later means changing this class
 * and the auth endpoints, and nothing else. Until then, treat XSS as a credential-theft risk and
 * keep Angular's built-in sanitisation on (never use `bypassSecurityTrust*` on user content).
 *
 * <p>Legacy TRMS used a `JSESSIONID` cookie, which was httpOnly and therefore safer in this one
 * respect — but its logout called `invalidateHttpSession(false)`, so signing out never actually
 * ended the server-side session.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {

  /** Namespaced so several apps on one origin cannot collide. */
  private static readonly REFRESH_TOKEN_KEY = 'trms.refreshToken';

  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly expiresAtSignal = signal<Date | null>(null);

  readonly accessToken = this.accessTokenSignal.asReadonly();

  /**
   * safeenBT's login/refresh responses carry no separate `expiresAt` field — the token's own `exp`
   * claim (15 minutes from issue, per `JwtServiceImpl`) is the only source of truth for it, so it is
   * decoded here rather than trusted from a response field that does not exist.
   */
  setAccessToken(token: string): void {
    this.accessTokenSignal.set(token);
    this.expiresAtSignal.set(decodeJwtExpiry(token));
  }

  /**
   * @param skewSeconds treat the token as expired this many seconds early, so a request does not
   *                    leave the browser valid and arrive expired
   */
  isAccessTokenExpired(skewSeconds = 30): boolean {
    const expiresAt = this.expiresAtSignal();
    if (!expiresAt) {
      return true;
    }
    return expiresAt.getTime() - skewSeconds * 1000 <= Date.now();
  }

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(TokenStorage.REFRESH_TOKEN_KEY);
    } catch {
      // Storage can throw in private-browsing modes or when disabled by policy. Losing
      // persistence is acceptable; crashing the app is not.
      return null;
    }
  }

  setRefreshToken(token: string): void {
    try {
      localStorage.setItem(TokenStorage.REFRESH_TOKEN_KEY, token);
    } catch {
      // Session simply will not survive a reload.
    }
  }

  clear(): void {
    this.accessTokenSignal.set(null);
    this.expiresAtSignal.set(null);
    try {
      localStorage.removeItem(TokenStorage.REFRESH_TOKEN_KEY);
    } catch {
      // nothing recoverable to do
    }
  }
}
