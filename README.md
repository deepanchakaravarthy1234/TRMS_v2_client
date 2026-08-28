# TRMS Frontend

Angular 20 client for the TRMS migration. Contains the **authentication foundation only** — no
business module has been migrated yet.

Angular 20.3 · TypeScript 5.9 · standalone components · signals · SCSS

## Run

```bash
npm start
```

Serves on <http://localhost:4200>. Expects the API gateway on `http://localhost:8080`.

```bash
npm run build
```

```bash
npx ng test --watch=false --browsers=ChromeHeadless
```

## Project layout

```
src/app/
├── core/                     cross-cutting, app-wide singletons
│   ├── config/api.config.ts  gateway URL + default tenant (injection tokens)
│   ├── auth/
│   │   ├── auth.models.ts        wire contracts for /auth/*
│   │   ├── auth.service.ts       session state, login/refresh/logout
│   │   ├── token-storage.service.ts  where each token lives
│   │   ├── auth.interceptor.ts   bearer header + 401 refresh-and-retry
│   │   └── auth.guard.ts         authGuard / guestGuard
│   ├── http/
│   │   ├── api.models.ts         ApiResponse, ApiError, ApiFailure
│   │   └── error.interceptor.ts  normalises every failure
│   ├── tenant/tenant.service.ts
│   └── notification/notification.service.ts
├── layout/shell/             authenticated frame (header, sign-out, toasts)
├── modules/                  business modules mount here, one folder each
│   ├── auth/login/
│   ├── auth/change-password/
│   └── home/                 placeholder landing screen
├── app.routes.ts
└── app.config.ts
```

`modules/` mirrors the domain grouping of the legacy nav (master, operation, finance, …). Add each
migrated module as `modules/<domain>/<module>/` with its own `*.routes.ts`, and mount it as a child
of the shell route in `app.routes.ts`.

## API contract this client expects

Base: `{gateway}/api/v1/{tenantId}/auth`

| Method | Path | Auth |
|---|---|---|
| POST | `/login` | public |
| POST | `/refresh` | public (token in body) |
| POST | `/logout` | public (token in body) |
| GET | `/me` | bearer |
| GET | `/permissions` | bearer |
| POST | `/change-password` | bearer |

Success bodies are wrapped: `{ success, message, data, timestamp }` — the payload is under `data`.
Failures are unwrapped: `{ timestamp, status, code, message, field?, violations? }`.

Clients branch on `code`, never on `message`.

## Decisions worth knowing

**Token storage.** The access token is held **in memory only** and is lost on reload. The refresh
token goes to `localStorage` so a refresh does not force re-login; on startup `restoreSession()`
exchanges it for a new access token.

localStorage is readable by any script on this origin, so a successful XSS can steal the refresh
token. The stronger design is an httpOnly `SameSite` cookie, which requires the auth service to set
cookies instead of returning tokens in the body, plus CSRF protection. Swapping later touches
`TokenStorage` and the auth endpoints and nothing else.

**Single-flight refresh.** When several queued requests 401 at once, `AuthService` issues exactly one
refresh and shares the result. Refresh tokens are single-use with rotation, so parallel refreshes
would present an already-redeemed token — which the server treats as theft and answers by revoking
every session.

**Tenant resolution.** Legacy carried the tenant in the UI URL (`/{tenantid}/truck/list`). Here the
UI URLs are clean; the tenant is resolved once at startup from `?tenant=` or the configured default,
and after sign-in the token is authoritative. It still appears in every API path.

A deployed environment should resolve the tenant from the hostname (subdomain per tenant) rather than
a query parameter. The tenant is not a security boundary on its own — the token carries the
authoritative tenant and the server rejects a mismatch.

**Guards are usability, not security.** `authGuard` keeps a signed-out user off protected screens and
diverts anyone flagged `mustChangePassword`. Authorisation is enforced server-side on every request.
Legacy inverted this: rights were checked only to hide buttons while the endpoints stayed open to any
authenticated session.

**Interceptor order matters.** `authInterceptor` runs before `errorInterceptor` so it sees the raw
`HttpErrorResponse` and can retry a 401. Reversing them breaks the retry.

## Configuration

Both are `InjectionToken`s in `core/config/api.config.ts`, overridable per environment:

| Token | Default |
|---|---|
| `API_BASE_URL` | `http://localhost:8080` |
| `DEFAULT_TENANT_ID` | `trms_ina_oct_11` |

## Status

- Auth foundation — **done**, 23 tests passing
- Backend — **not present in this repo.** This client is written against the contract above; the
  gateway and auth service need to exist before anything runs end to end.
- Business modules — none migrated yet
