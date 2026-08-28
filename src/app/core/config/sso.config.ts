import { InjectionToken } from '@angular/core';

export type SsoProviderId = 'azure' | 'google';

export interface SsoProvider {
  readonly id: SsoProviderId;
  readonly label: string;
  /**
   * Path on the gateway that starts the flow.
   *
   * <p>Microsoft is SAML 2.0 — `SamlRelyingPartyConfig.REGISTRATION_ID` is `azure`, and the gateway
   * routes `/saml2/**` straight to jwtauth-service without the auth filter.
   *
   * <p>Google would be OAuth 2.0, hence the different prefix. See {@link enabled}.
   */
  readonly startPath: string;
  /**
   * Whether the backend can actually service this provider.
   *
   * <p>Both are `true`: Google OAuth2 login is now implemented end to end (`oauth2Login()`,
   * `GoogleOAuth2SuccessHandler`, the gateway's `/oauth2/**` route) the same way SAML already was.
   * Each still requires its own real configuration to actually work at runtime — Google needs
   * `spring.security.oauth2.client.registration.google.client-id`/`client-secret` set to real
   * values from Google Cloud Console; Microsoft needs `gfs.saml.enabled=true` plus the
   * `gfs.saml.azure.*` metadata properties — without which the backend does not register the
   * filter and the redirect 404s. That is a deployment-config question, not a missing feature, so
   * it is not modelled here.
   */
  readonly enabled: boolean;
  /** Shown on the disabled button, explaining why. */
  readonly disabledReason?: string;
}

/**
 * Federated sign-in options offered on the login screen.
 *
 * <p>An injection token rather than a constant so a deployment can override the list — or flip
 * Google's `enabled` to true the moment its backend lands — without touching the login component.
 */
export const SSO_PROVIDERS = new InjectionToken<readonly SsoProvider[]>('SSO_PROVIDERS', {
  providedIn: 'root',
  factory: () => [
    {
      id: 'azure',
      label: 'Microsoft',
      startPath: '/saml2/authenticate/azure',
      enabled: true,
    },
    {
      id: 'google',
      label: 'Google',
      startPath: '/oauth2/authorization/google',
      enabled: true,
    },
  ],
});
