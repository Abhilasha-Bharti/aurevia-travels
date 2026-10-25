import { describe, it, expect } from 'vitest';
import { adminApiClient } from '../api-client';

describe('Admin API Client Configuration', () => {
  it('configures X-Requested-With header as XMLHttpRequest by default', () => {
    expect(adminApiClient.defaults.headers['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('configures Content-Type and withCredentials', () => {
    expect(adminApiClient.defaults.headers['Content-Type']).toBe('application/json');
    expect(adminApiClient.defaults.withCredentials).toBe(true);
  });
});
