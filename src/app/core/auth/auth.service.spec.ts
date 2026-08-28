import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../config/api.config';
import { JwtLoginResponse } from './auth.models';
import { AuthService, MfaChallenge } from './auth.service';
import { TokenStorage } from './token-storage.service';

const BASE = 'http://api.test';
const AUTH_URL = `${BASE}/api/v1/auth/authentication`;
const RESOURCE_URL = `${BASE}/api/v1/auth/resource`;

/**
 * A minimal, structurally valid JWT — three base64url segments — carrying an `exp` far in the
 * future, so {@link decodeJwtExpiry} can read it the same way it would a real token from
 * jwtauth-service. The signature segment is not a real signature; nothing in this test suite
 * validates it, exactly like the frontend never validates it either (see jwt.util.ts).
 */
function fakeJwt(expiresInSeconds = 900): string {
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = { sub: 'jdoe', exp: Math.floor(Date.now() / 1000) + expiresInSeconds };
  const b64 = (obj: unknown) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64(header)}.${b64(payload)}.signature`;
}

function loginResponse(overrides: Partial<JwtLoginResponse> = {}): JwtLoginResponse {
  const token = fakeJwt();
  return {
    token,
    accessToken: token,
    type: 'Bearer',
    tokenType: 'Bearer',
    refreshToken: 'refresh-1',
    username: 'jdoe',
    email: 'jdoe@example.com',
    name: 'J Doe',
    empName: 'J Doe',
    companyCode: 'C001',
    referenceId: 'REF-1',
    port: '1',
    agent: false,
    avatar: '',
    status: 'online',
    roles: [{ authority: 'ROLE_USER' }],
    role: 'Admin',
    success: true,
    message: 'Success',
    failedAttemptsCount: 0,
    mfaRequired: false,
    mfaToken: null,
    ...overrides,
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let tokens: TokenStorage;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(TokenStorage);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  // ------------------------------------------------------------------ login

  it('starts in an unknown state, so a guard knows to try a session restore', () => {
    expect(service.status()).toBe('unknown');
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('posts to the real jwtauth-service login path', () => {
    service.login({ username: 'jdoe', password: 'secret' }).subscribe();

    const req = httpMock.expectOne(`${AUTH_URL}/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'jdoe', password: 'secret' });
    req.flush(loginResponse());
  });

  it('stores both tokens and the user on a successful login', () => {
    service.login({ username: 'jdoe', password: 'secret' }).subscribe();
    httpMock.expectOne(`${AUTH_URL}/login`).flush(loginResponse());

    expect(service.isAuthenticated()).toBeTrue();
    expect(service.user()?.username).toBe('jdoe');
    expect(service.user()?.companyCode).toBe('C001');
    expect(tokens.getRefreshToken()).toBe('refresh-1');
  });

  it('keeps the access token out of localStorage', () => {
    service.login({ username: 'jdoe', password: 'secret' }).subscribe();
    httpMock.expectOne(`${AUTH_URL}/login`).flush(loginResponse());

    // The access token is the credential that authorises requests; it must never be
    // persisted where a later script can read it.
    expect(JSON.stringify(localStorage)).not.toContain(tokens.accessToken());
  });

  it('resolves an MFA challenge instead of a session when the account requires it', () => {
    let result: unknown;
    service.login({ username: 'jdoe', password: 'secret' }).subscribe((r) => (result = r));

    httpMock.expectOne(`${AUTH_URL}/login`).flush(
      loginResponse({ mfaRequired: true, mfaToken: 'mfa-token-1', token: null, accessToken: null, refreshToken: null }),
    );

    expect(result).toEqual({ mfaToken: 'mfa-token-1' } as MfaChallenge);
    // No session established yet — MFA has not been completed.
    expect(service.isAuthenticated()).toBeFalse();
  });

  it('completes a session via mfa-verify', () => {
    let result: unknown;
    service.verifyMfa({ mfaToken: 'mfa-token-1', code: '123456' }).subscribe((r) => (result = r));

    const req = httpMock.expectOne(`${AUTH_URL}/mfa-verify`);
    expect(req.request.body).toEqual({ mfaToken: 'mfa-token-1', code: '123456' });
    req.flush(loginResponse());

    expect(service.isAuthenticated()).toBeTrue();
    expect((result as { username: string }).username).toBe('jdoe');
  });

  // ---------------------------------------------------------------- refresh

  it('de-duplicates concurrent refreshes into a single request', () => {
    tokens.setRefreshToken('refresh-1');

    service.refreshAccessToken().subscribe();
    service.refreshAccessToken().subscribe();
    service.refreshAccessToken().subscribe();

    const req = httpMock.expectOne(`${AUTH_URL}/refresh-token`);
    req.flush({ accessToken: fakeJwt(), refreshToken: 'refresh-2' });

    expect(tokens.getRefreshToken()).toBe('refresh-2');
  });

  it('sends the refresh token as a JSON body', () => {
    tokens.setRefreshToken('refresh-1');
    service.refreshAccessToken().subscribe();

    const req = httpMock.expectOne(`${AUTH_URL}/refresh-token`);
    expect(req.request.body).toEqual({ refreshToken: 'refresh-1' });
    req.flush({ accessToken: fakeJwt(), refreshToken: 'refresh-2' });
  });

  it('clears the session when the refresh token is rejected', () => {
    tokens.setRefreshToken('stale');

    service.refreshAccessToken().subscribe({ error: () => undefined });
    httpMock.expectOne(`${AUTH_URL}/refresh-token`)
      .flush('Refresh token is invalid due to logout', { status: 401, statusText: 'Unauthorized' });

    expect(service.status()).toBe('anonymous');
    expect(tokens.getRefreshToken()).toBeNull();
  });

  it('fails without calling the server when there is no refresh token', () => {
    let errored = false;
    service.refreshAccessToken().subscribe({ error: () => (errored = true) });

    httpMock.expectNone(`${AUTH_URL}/refresh-token`);
    expect(errored).toBeTrue();
  });

  // -------------------------------------------------------- session restore

  it('reports anonymous without a network call when nothing is stored', () => {
    let restored: boolean | undefined;
    service.restoreSession().subscribe((value) => (restored = value));

    httpMock.expectNone(`${AUTH_URL}/refresh-token`);
    expect(restored).toBeFalse();
    expect(service.status()).toBe('anonymous');
  });

  it('restores a session by refreshing then loading the current user', () => {
    tokens.setRefreshToken('refresh-1');

    let restored: boolean | undefined;
    service.restoreSession().subscribe((value) => (restored = value));

    httpMock.expectOne(`${AUTH_URL}/refresh-token`)
      .flush({ accessToken: fakeJwt(), refreshToken: 'refresh-2' });
    httpMock.expectOne(`${RESOURCE_URL}/getLoggedInUserDetail`)
      .flush(loginResponse({ token: null, accessToken: null, refreshToken: null }));

    expect(restored).toBeTrue();
    expect(service.isAuthenticated()).toBeTrue();
    expect(service.user()?.username).toBe('jdoe');
  });

  it('resolves false rather than erroring when the stored token is dead', () => {
    tokens.setRefreshToken('dead');

    let restored: boolean | undefined;
    service.restoreSession().subscribe((value) => (restored = value));
    httpMock.expectOne(`${AUTH_URL}/refresh-token`)
      .flush('Invalid or expired refresh token', { status: 401, statusText: 'Unauthorized' });

    expect(restored).toBeFalse();
    expect(service.status()).toBe('anonymous');
  });

  // ----------------------------------------------------------------- logout

  it('sends the bearer token to /resource/logout', () => {
    service.login({ username: 'jdoe', password: 'secret' }).subscribe();
    httpMock.expectOne(`${AUTH_URL}/login`).flush(loginResponse());

    service.logout().subscribe();
    const req = httpMock.expectOne(`${RESOURCE_URL}/logout`);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${tokens.accessToken()}`);
    req.flush('Logged out successfully');
  });

  it('clears the local session even when the server call fails', () => {
    service.login({ username: 'jdoe', password: 'secret' }).subscribe();
    httpMock.expectOne(`${AUTH_URL}/login`).flush(loginResponse());

    service.logout().subscribe();
    httpMock.expectOne(`${RESOURCE_URL}/logout`).error(new ProgressEvent('offline'));

    expect(service.isAuthenticated()).toBeFalse();
    expect(tokens.getRefreshToken()).toBeNull();
    expect(tokens.accessToken()).toBeNull();
  });

  it('skips the server call when there is no access token to revoke', () => {
    service.logout().subscribe();

    httpMock.expectNone(`${RESOURCE_URL}/logout`);
    expect(service.status()).toBe('anonymous');
  });
});
