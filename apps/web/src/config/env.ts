export const env = {
  apiUrl: import.meta.env.VITE_API_URL?.trim() || 'http://localhost:3001/api/v1',
} as const;
