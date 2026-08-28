/**
 * What components actually catch, after {@code errorInterceptor} has normalised the raw HTTP
 * failure.
 *
 * <p>Unlike a typical API, safeenBT has no consistent error envelope. Reading across
 * `AuthController` and `ResourceAccessController`:
 *  - Most failures: `ResponseEntity.status(...).body(Map.of("message", "..."))` → JSON object.
 *  - Some failures: `ResponseEntity.badRequest().body("Missing access token")` → a bare string,
 *    not JSON at all.
 *  - No error code, no field-level violations, no envelope — just a status and (usually) a message.
 *
 * {@link ApiFailure} absorbs that inconsistency so a component never has to know which shape a
 * given endpoint happened to choose.
 */
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    override readonly message: string,
  ) {
    super(message);
    this.name = 'ApiFailure';
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isForbidden(): boolean {
    return this.status === 403;
  }

  /** Network failure, CORS block, or the gateway itself unreachable — never reached a service. */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}
