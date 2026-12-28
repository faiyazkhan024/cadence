import type { HealthCheckResponse } from '@cadence/shared-types';
import { apiClient } from './api-client';

export const healthApi = {
  getHealth(): Promise<HealthCheckResponse> {
    return apiClient.get<HealthCheckResponse>('/health', { skipAuth: true });
  },
};
