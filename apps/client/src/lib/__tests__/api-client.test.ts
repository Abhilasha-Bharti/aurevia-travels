import { describe, it, expect } from 'vitest';
import { apiClient } from '../api-client';

describe('Client API Client Configuration', () => {
  it('configures X-Requested-With header as XMLHttpRequest by default', () => {
    expect(apiClient.defaults.headers['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('configures Content-Type and withCredentials', () => {
    expect(apiClient.defaults.headers['Content-Type']).toBe('application/json');
    expect(apiClient.defaults.withCredentials).toBe(true);
  });
});
