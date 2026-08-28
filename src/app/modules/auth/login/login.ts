import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService, MfaChallenge } from '../../../core/auth/auth.service';
import { CurrentUser, SSO_ERROR_MESSAGES } from '../../../core/auth/auth.models';
import { SSO_PROVIDERS, SsoProvider, SsoProviderId } from '../../../core/config/sso.config';
import { ApiFailure } from '../../../core/http/api.models';

type FormState = 'idle' | 'submitting' | 'success' | 'error';

function isMfaChallenge(result: CurrentUser | MfaChallenge): result is MfaChallenge {
  return 'mfaToken' in result;
}

/**
 * Sign-in screen, integrated directly against `jwtauth-service` (via the safeenBT gateway) — see
 * `AuthService` for the endpoint contract this was built from.
 *
 * <p>Two stages, both handled inline on this one screen rather than as separate routes:
 *  1. Username + password → `POST /login`. Most accounts finish here.
 *  2. If the account has MFA enabled, step 1 returns a challenge instead of a session, and the form
 *     swaps to a verification-code field that posts to `POST /mfa-verify`.
 *
 * <p>The container-yard photo panel and overall layout are unchanged from the previous design pass —
 * this rewrite only touches what talks to the backend.
 */
@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly formState = signal<FormState>('idle');
  protected readonly errorMessage = signal<string | null>(null);

  /** Set once `/login` returns an MFA challenge; switches the template to the code-entry step. */
  protected readonly mfaChallenge = signal<MfaChallenge | null>(null);

  protected readonly form = this.formBuilder.nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(60)]],
    password: ['', [Validators.required, Validators.maxLength(200)]],
    remember: [false],
  });

  protected readonly mfaForm = this.formBuilder.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  protected readonly ssoProviders = inject(SSO_PROVIDERS);

  /** Which provider the browser is currently leaving for, if any. */
  protected readonly ssoPending = signal<SsoProviderId | null>(null);

  constructor() {
    // SAML and Google OAuth2 failures both redirect back here as `/sign-in?error=<code>`;
    // surface the matching message rather than dropping the user on a silent, blank form.
    const code = this.route.snapshot.queryParamMap.get('error');
    if (code) {
      this.errorMessage.set(
        SSO_ERROR_MESSAGES[code] ?? 'Single sign-on could not be completed. Please try again.',
      );
    }
  }

  private get returnUrl(): string | null {
    return this.route.snapshot.queryParamMap.get('returnUrl');
  }

  protected submit(): void {
    if (this.formState() === 'submitting') {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.formState.set('submitting');
    this.errorMessage.set(null);

    const { username, password } = this.form.getRawValue();

    this.auth.login({ username, password }).subscribe({
      next: (result) => {
        if (isMfaChallenge(result)) {
          this.formState.set('idle');
          this.mfaChallenge.set(result);
          return;
        }
        this.formState.set('success');
        // A brief, visible confirmation before the route changes — long enough to register,
        // short enough not to feel like a delay.
        setTimeout(() => this.proceedAfterSignIn(), 320);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected submitMfa(): void {
    const challenge = this.mfaChallenge();
    if (!challenge || this.formState() === 'submitting') {
      return;
    }
    if (this.mfaForm.invalid) {
      this.mfaForm.markAllAsTouched();
      return;
    }

    this.formState.set('submitting');
    this.errorMessage.set(null);

    this.auth.verifyMfa({ mfaToken: challenge.mfaToken, code: this.mfaForm.getRawValue().code }).subscribe({
      next: () => {
        this.formState.set('success');
        setTimeout(() => this.proceedAfterSignIn(), 320);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  /**
   * Hands off to the chosen identity provider.
   *
   * <p>Leaves the SPA entirely, so there is no success path to handle here — the backend brings the
   * user back to `/auth/saml/callback` or to `/sign-in?error=…`. The pending flag only covers the
   * moment before the browser navigates away.
   */
  protected signInWithSso(provider: SsoProvider): void {
    if (!provider.enabled || this.ssoPending()) {
      return;
    }
    this.ssoPending.set(provider.id);
    this.errorMessage.set(null);
    this.auth.beginSsoLogin(provider.startPath);
  }

  /** Abandons the MFA step and returns to username/password — e.g. after too many wrong codes. */
  protected cancelMfa(): void {
    this.mfaChallenge.set(null);
    this.mfaForm.reset();
    this.errorMessage.set(null);
  }

  protected invalid(control: 'username' | 'password'): boolean {
    const field = this.form.controls[control];
    return field.invalid && (field.touched || field.dirty);
  }

  private fail(error: unknown): void {
    this.formState.set('error');
    this.errorMessage.set(
      error instanceof ApiFailure ? error.message : 'Unable to sign in. Please try again.',
    );
  }

  private proceedAfterSignIn(): void {
    const returnUrl = this.returnUrl;
    void this.router.navigateByUrl(returnUrl && returnUrl !== '/login' ? returnUrl : '/');
  }
}
