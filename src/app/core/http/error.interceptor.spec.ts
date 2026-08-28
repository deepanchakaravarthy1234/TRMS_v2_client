import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ApiFailure } from './api.models';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('reads message from a JSON error body — the Map.of("message", ...) shape', (done) => {
    http.get('/x').subscribe({
      error: (error: ApiFailure) => {
        expect(error).toBeInstanceOf(ApiFailure);
        expect(error.status).toBe(401);
        expect(error.message).toBe('Invalid password.');
        expect(error.isUnauthorized).toBeTrue();
        done();
      },
    });

    httpMock.expectOne('/x').flush(
      { message: 'Invalid password.' },
      { status: 401, statusText: 'Unauthorized' },
    );
  });

  it('reads message from a bare-string error body — ResponseEntity.badRequest().body("...")', (done) => {
    http.get('/x').subscribe({
      error: (error: ApiFailure) => {
        expect(error.message).toBe('Missing access token');
        done();
      },
    });

    httpMock.expectOne('/x').flush('Missing access token', {
      status: 400,
      statusText: 'Bad Request',
    });
  });

  it('reports a connection failure as a network error rather than a silent empty result', (done) => {
    http.get('/x').subscribe({
      error: (error: ApiFailure) => {
        expect(error.status).toBe(0);
        expect(error.isNetworkError).toBeTrue();
        done();
      },
    });

    httpMock.expectOne('/x').error(new ProgressEvent('error'));
  });

  it('falls back to a generic message for an unrecognised body shape', (done) => {
    http.get('/x').subscribe({
      error: (error: ApiFailure) => {
        expect(error.status).toBe(500);
        expect(error.message).toBe('An unexpected error occurred.');
        done();
      },
    });

    httpMock.expectOne('/x').flush({ unexpected: 'shape' }, {
      status: 500,
      statusText: 'Server Error',
    });
  });

  it('flags 403 distinctly from 401', (done) => {
    http.get('/x').subscribe({
      error: (error: ApiFailure) => {
        expect(error.isForbidden).toBeTrue();
        expect(error.isUnauthorized).toBeFalse();
        done();
      },
    });

    httpMock.expectOne('/x').flush(
      { message: 'Account locked. Contact administrator.' },
      { status: 403, statusText: 'Forbidden' },
    );
  });
});
