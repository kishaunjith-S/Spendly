import { useQuery } from '@tanstack/react-query';

import { api } from './client';

/** 'up', or 'down' when the server answers but its database doesn't. No answer throws an API error. */
export async function fetchHealth(client = api) {
  try {
    const { data } = await client.get('/api/v1/health');
    return data?.status === 'UP' ? 'up' : 'down';
  } catch (error) {
    if (error.status === 503) return 'down';
    throw error;
  }
}

export function useHealth() {
  // No automatic retries: the person taps Try again, so they see what's happening.
  return useQuery({ queryKey: ['health'], queryFn: () => fetchHealth(), retry: false });
}
