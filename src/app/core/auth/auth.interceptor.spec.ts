import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE_URL } from '../config/api.config';
import { authInterceptor } from './auth.interceptor';
import { skipAuthContext } from './auth.service';
import { TokenStorage } from './token-storage.service';

const BASE = 'http://api.test';

/** Same structurally-valid-but-unsigned JWT approach as auth.service.spec.ts. */
function fakeJwt(expiresInSeconds: number): string {
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = { sub: 'jdoe', exp: Math.floor(Date.now() / 1000) + expiresInSeconds };
  const b64 = (obj: unknown) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${b64(header)}.${b64(payload)}.signature`;
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let tokens: TokenStorage;

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(TokenStorage);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('attaches the bearer token', () => {
    tokens.setAccessToken(fakeJwt(900));

    http.get('/data').subscribe();

    const req = httpMock.expectOne('/data');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${tokens.accessToken()}`);
    req.flush({});
  });

  it('sends no Authorization header when there is no token', () => {
    http.get('/data').subscribe();

    const req = httpMock.expectOne('/data');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('leaves SKIP_AUTH requests untouched', () => {
    tokens.setAccessToken(fakeJwt(900));

    // Login/refresh/mfa-verify carry their own concerns; attaching a stale bearer would be
    // wrong and retrying them on 401 would recurse forever.
    http.post('/auth/login', {}, { context: skipAuthContext() }).subscribe();

    const req = httpMock.expectOne('/auth/login');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('refreshes once on 401 and replays the original request', () => {
    tokens.setAccessToken(fakeJwt(-10)); // already expired
    tokens.setRefreshToken('refresh-1');

    let body: unknown;
    http.get('/data').subscribe((value) => (body = value));

    const expiredToken = tokens.accessToken();
    httpMock.expectOne(
      (r) => r.url === '/data' && r.headers.get('Authorization') === `Bearer ${expiredToken}`,
    ).flush({}, { status: 401, statusText: 'Unauthorized' });

    const newToken = fakeJwt(900);
    httpMock.expectOne(`${BASE}/api/v1/auth/authentication/refresh-token`).flush({
      accessToken: newToken,
      refreshToken: 'refresh-2',
    });

    httpMock.expectOne(
      (r) => r.url === '/data' && r.headers.get('Authorization') === `Bearer ${newToken}`,
    ).flush({ ok: true });

    expect(body).toEqual({ ok: true });
  });

  it('does not attempt a refresh when no refresh token is held', () => {
    tokens.setAccessToken(fakeJwt(-10));

    let status: number | undefined;
    http.get('/data').subscribe({ error: (e) => (status = e.status) });

    httpMock.expectOne('/data').flush({}, { status: 401, statusText: 'Unauthorized' });

    httpMock.expectNone(`${BASE}/api/v1/auth/authentication/refresh-token`);
    expect(status).toBe(401);
  });

  it('surfaces the original 401 when the refresh itself fails', () => {
    tokens.setAccessToken(fakeJwt(-10));
    tokens.setRefreshToken('dead');

    let status: number | undefined;
    http.get('/data').subscribe({ error: (e) => (status = e.status) });

    httpMock.expectOne('/data').flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${BASE}/api/v1/auth/authentication/refresh-token`)
      .flush('Invalid or expired refresh token', { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
  });

  it('does not retry a non-401 failure', () => {
    tokens.setAccessToken(fakeJwt(900));
    tokens.setRefreshToken('refresh-1');

    let status: number | undefined;
    http.get('/data').subscribe({ error: (e) => (status = e.status) });

    httpMock.expectOne('/data').flush({}, { status: 500, statusText: 'Server Error' });

    httpMock.expectNone(`${BASE}/api/v1/auth/authentication/refresh-token`);
    expect(status).toBe(500);
  });
});
