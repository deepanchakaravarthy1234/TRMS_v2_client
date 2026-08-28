/**
 * Wire contracts for `jwtauth-service`, mirrored field-for-field from the real backend at
 * `D:\Migration\safeenBT\jwtauth-service\src\main\java\com\safeenbt\jwtauth`.
 *
 * <p>Nothing here is invented. Where the backend duplicates a value under two JSON keys (Jackson
 * serialises every public getter, and `JwtResponse` has both `getToken()`/`getAccessToken()` and
 * `getType()`/`getTokenType()` returning the same field), both keys are modelled so `strict` mode
 * doesn't complain about an unread property — the service picks one and ignores the other.
 */

/** Body of `POST /api/v1/auth/authentication/login`. Field is `username`, even for an email login. */
export interface LoginRequest {
  readonly username: string;
  readonly password: string;
}

/**
 * One entry of `JwtResponse.roles`, a `List<GrantedAuthority>` — Spring Security serialises
 * `SimpleGrantedAuthority` as `{ "authority": "..." }`.
 */
export interface GrantedAuthorityDto {
  readonly authority: string;
}

/**
 * Response shape for `/login`, `/mfa-verify`, and `/signup` — all three build a `JwtResponse`.
 *
 * <p>Not wrapped in an envelope: this is the raw response body, unlike some other services in this
 * workspace that wrap payloads in `{ success, data }`. safeenBT does not.
 *
 * <p>Two authentication outcomes share this one shape:
 *  - Normal: `mfaRequired` is false, `token`/`refreshToken` are populated.
 *  - MFA required: `mfaRequired` is true, `mfaToken` is populated, `token`/`refreshToken` are not —
 *    the flow must continue with `POST /mfa-verify` before a usable session exists.
 */
export interface JwtLoginResponse {
  readonly token: string | null;
  readonly accessToken: string | null; // duplicate of `token`
  readonly type: string; // "Bearer"
  readonly tokenType: string; // duplicate of `type`
  readonly refreshToken: string | null;

  readonly username: string;
  readonly email: string;
  readonly name: string;
  readonly empName: string;
  readonly companyCode: string;
  readonly referenceId: string;
  readonly port: string;
  readonly agent: boolean;
  readonly avatar: string;
  readonly status: string;

  readonly roles: readonly GrantedAuthorityDto[];
  readonly role: string;

  readonly success: boolean;
  readonly message: string;
  readonly failedAttemptsCount: number | null;

  readonly mfaRequired: boolean;
  readonly mfaToken: string | null;
}

/** Body of `POST /api/v1/auth/authentication/mfa-verify`. */
export interface MfaVerifyRequest {
  readonly mfaToken: string;
  readonly code: string;
}

/**
 * Body of `POST /api/v1/auth/authentication/refresh-token`.
 *
 * <p>The endpoint's Spring signature is `@RequestBody String map` — it reads the raw body as text
 * and parses it as JSON itself (`new JSONObject(map)`) rather than binding to a typed object. A
 * normal `HttpClient.post(url, { refreshToken })` with the default JSON content type satisfies this
 * identically to a typed body; nothing special is needed on the client side.
 */
export interface RefreshTokenRequest {
  readonly refreshToken: string;
}

/**
 * Response shape for a successful refresh — deliberately NOT `JwtLoginResponse`. The endpoint
 * returns only `{ accessToken, refreshToken }`, with no user profile and no `success`/`message`.
 */
export interface RefreshTokenResponse {
  readonly accessToken: string;
  readonly refreshToken: string;
}

/**
 * The user payload SAML sign-in hands back, base64url-encoded in the callback fragment.
 *
 * <p>Built by `SamlAuthenticationSuccessHandler` — a different, smaller shape than
 * {@link JwtLoginResponse}, so it is modelled separately rather than reused. `roles` is a
 * `List<GrantedAuthority>`, hence the same `{ authority }` wrapper as elsewhere.
 */
export interface SamlUserPayload {
  readonly username: string;
  readonly email: string;
  readonly roles: readonly GrantedAuthorityDto[];
  readonly port: string;
  readonly agent: boolean;
  readonly referenceId: string;
  readonly companyCode: string;
  readonly empName: string;
  readonly status: string;
  readonly avatar: string;
}

/**
 * Error codes `/sign-in?error=…` can arrive with — both `SamlAuthenticationSuccessHandler` /
 * `…FailureHandler` (`sso_*`) and `GoogleOAuth2SuccessHandler` (`oauth2_*`) redirect here on
 * failure, and neither provisions an unregistered account: a Google or SSO identity with no
 * matching `app_user` row is rejected, not auto-created, so `oauth2_user_not_provisioned` reads
 * the same as SAML's `sso_user_not_provisioned`.
 */
export const SSO_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  sso_invalid_principal: 'Single sign-on returned an account we could not read. Contact IT support.',
  sso_missing_email: 'Your organisation account did not supply an email address.',
  sso_user_not_provisioned: 'That account is not registered in TRMS. Contact your administrator.',
  sso_user_disabled: 'That account is disabled. Contact your administrator.',
  sso_user_details_error: 'Signed in, but your TRMS profile could not be loaded.',
  oauth2_invalid_principal: 'Google sign-in returned an account we could not read. Contact IT support.',
  oauth2_missing_profile: 'Your Google account did not supply an email address.',
  oauth2_user_not_provisioned: 'That Google account is not registered in TRMS. Contact your administrator.',
  oauth2_user_disabled: 'That account is disabled. Contact your administrator.',
  oauth2_user_details_error: 'Signed in, but your TRMS profile could not be loaded.',
};

/**
 * The authenticated caller, as the frontend uses it.
 *
 * <p>A trimmed projection of {@link JwtLoginResponse} — the fields a signed-in session actually
 * needs, independent of which endpoint (`/login`, `/mfa-verify`, or `/getLoggedInUserDetail`)
 * produced them.
 */
export interface CurrentUser {
  readonly username: string;
  readonly email: string;
  readonly name: string;
  readonly empName: string;
  readonly companyCode: string;
  readonly referenceId: string;
  readonly roles: readonly string[];
}

export function toCurrentUser(response: JwtLoginResponse): CurrentUser {
  return {
    username: response.username,
    email: response.email,
    name: response.name,
    empName: response.empName,
    companyCode: response.companyCode,
    referenceId: response.referenceId,
    roles: response.roles.map((r) => r.authority),
  };
}

/**
 * SAML's payload carries no `name` field — only `empName` — so that stands in for the display
 * name. Everything downstream already falls back through `name || empName || username`.
 */
export function samlUserToCurrentUser(payload: SamlUserPayload): CurrentUser {
  return {
    username: payload.username,
    email: payload.email,
    name: payload.empName,
    empName: payload.empName,
    companyCode: payload.companyCode,
    referenceId: payload.referenceId,
    roles: (payload.roles ?? []).map((r) => r.authority),
  };
}
