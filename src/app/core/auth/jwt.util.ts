/**
 * Reads the `exp` claim out of a JWT, without validating the signature.
 *
 * <p>Signature validation is the server's job — jwtauth-service and every business service behind
 * the gateway verify it independently. The frontend only needs `exp` to decide when to pre-emptively
 * refresh, so it is fine (and normal) for a client to read this without checking the signature. If
 * the token has been tampered with, every real request still gets rejected server-side.
 *
 * <p>safeenBT's `JwtServiceImpl` issues access tokens with a 15-minute TTL
 * (`System.currentTimeMillis() + 1000 * 60 * 15`) and never returns that expiry as a separate field
 * in {@link import('./auth.models').JwtLoginResponse} — `exp` inside the token is the only source of
 * truth for it.
 *
 * @returns the expiry instant, or `null` if the token is malformed or carries no `exp` claim
 */
export function decodeJwtExpiry(token: string): Date | null {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload['exp'] !== 'number') {
    return null;
  }
  // JWT `exp` is seconds since the epoch; Date wants milliseconds.
  return new Date(payload['exp'] * 1000);
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }

  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((char) => '%' + char.charCodeAt(0).toString(16).padStart(2, '0'))
        .join(''),
    );
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}
