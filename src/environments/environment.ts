/**
 * Development environment.
 *
 * <p>Points at the safeenBT gateway running locally (see
 * `D:\Migration\safeenBT\gateway-service`, port 8010 — confirmed in its
 * `application.properties` and in `CorsConfig`, which explicitly allows
 * `http://localhost:4200` as an origin).
 */
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8010',
};
