/**
 * Connectivity status for an individual runtime dependency.
 */
export type ServiceStatus = 'up' | 'down';

/**
 * Overall health state reported by the API health endpoint.
 */
export type HealthStatus = 'ok' | 'degraded' | 'error';

/**
 * Breakdown of core service statuses checked by the health endpoint.
 */
export interface HealthCheckServices {
  api: ServiceStatus;
  database: ServiceStatus;
}

/**
 * Response contract for `GET /api/v1/health`.
 */
export interface HealthCheckResponse {
  status: HealthStatus;
  timestamp: string;
  uptime: number;
  version?: string;
  services: HealthCheckServices;
}
