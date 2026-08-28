import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { WINDOW_LOCATION } from '../../../core/browser/window-location.token';

/**
 * Lands here after a successful Google sign-in.
 *
 * <p>`GoogleOAuth2SuccessHandler` redirects to `{uiBaseUrl}/auth/oauth2/callback` with
 * `#access=…&refresh=…&user=…` — same fragment shape as the SAML callback, same reasoning: the
 * tokens never reach server access logs or `Referer` headers this way.
 *
 * <p>This route is intentionally outside `authGuard`, same as `SamlCallback` — the user is not
 * authenticated when they arrive, and is not being asked to authenticate here either. It only
 * consumes a fragment the backend just produced.
 */
@Component({
  selector: 'app-oauth2-callback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="callback">
      <div class="panel">
        @if (error()) {
          <div class="mark mark--bad" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
                 stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 6l12 12M18 6 6 18"/>
            </svg>
          </div>
          <h1>Sign-in didn&rsquo;t complete</h1>
          <p role="alert">{{ error() }}</p>
          <button type="button" class="retry" (click)="backToSignIn()">Back to sign in</button>
        } @else {
          <div class="spinner" aria-hidden="true"></div>
          <h1>Completing sign-in&hellip;</h1>
          <p>Finishing your Google session.</p>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100dvh; }

    .callback {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background:
        radial-gradient(60rem 40rem at 12% -8%, rgba(53, 56, 245, 0.14) 0%, transparent 60%),
        #e6e8f0;
    }

    .panel {
      width: min(23rem, 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.55rem;
      padding: 2.25rem 2rem;
      text-align: center;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.75);
      border: 1px solid rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(20px) saturate(150%);
      -webkit-backdrop-filter: blur(20px) saturate(150%);
      box-shadow: 0 20px 40px -16px rgba(15, 23, 42, 0.26);
    }

    h1 {
      margin: 0.5rem 0 0;
      font-size: 1.15rem;
      font-weight: 700;
      letter-spacing: -0.015em;
      color: #0f172a;
    }

    p { margin: 0; font-size: 0.88rem; color: #64748b; line-height: 1.5; }

    .spinner {
      width: 2.2rem;
      height: 2.2rem;
      border-radius: 50%;
      border: 3px solid rgba(15, 23, 42, 0.12);
      border-top-color: #3538f5;
      animation: spin 0.85s linear infinite;
    }

    @keyframes spin { to { transform: rotate(360deg); } }

    .mark {
      display: grid;
      place-items: center;
      width: 2.9rem;
      height: 2.9rem;
      border-radius: 50%;
    }

    .mark--bad { background: rgba(239, 68, 68, 0.14); color: #ef4444; }

    .retry {
      margin-top: 0.9rem;
      padding: 0.6rem 1.2rem;
      border: none;
      border-radius: 10px;
      background: #0f172a;
      color: #fff;
      font: inherit;
      font-size: 0.86rem;
      font-weight: 600;
      cursor: pointer;

      &:hover { background: #1e293b; }
    }

    @media (prefers-reduced-motion: reduce) {
      .spinner { animation: none; border-top-color: rgba(15, 23, 42, 0.12); }
    }
  `,
})
export class Oauth2Callback implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly location = inject(WINDOW_LOCATION);

  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const fragment = this.location.hash;

    if (!fragment || fragment.length <= 1) {
      this.error.set('This sign-in link is missing its session details.');
      return;
    }

    try {
      this.auth.completeOAuth2Login(fragment);

      // Strip the fragment before navigating so the tokens do not sit in browser history
      // for the rest of the session. replaceState leaves no extra entry to go "back" to.
      this.location.replaceHash();

      void this.router.navigateByUrl('/');
    } catch (error: unknown) {
      this.error.set(
        error instanceof Error ? error.message : 'Unable to complete Google sign-in.',
      );
    }
  }

  protected backToSignIn(): void {
    void this.router.navigate(['/login']);
  }
}
