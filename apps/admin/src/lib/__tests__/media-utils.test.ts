import { describe, it, expect } from 'vitest';
import { resolveMediaUrl } from '../media-utils';

describe('Admin resolveMediaUrl', () => {
  it('prefixes /uploads URLs with API origin in separated deployments', () => {
    expect(
      resolveMediaUrl('/uploads/aurevia/hotels/room.jpg', 'https://api.aurevia.com/api/v1'),
    ).toBe('https://api.aurevia.com/uploads/aurevia/hotels/room.jpg');
  });

  it('preserves relative /uploads URLs in Vite dev proxy mode and leaves HTTPS URLs unchanged', () => {
    expect(resolveMediaUrl('/uploads/aurevia/hotels/room.jpg', '/api/v1')).toBe(
      '/uploads/aurevia/hotels/room.jpg',
    );
    expect(
      resolveMediaUrl('https://res.cloudinary.com/demo/image/upload/v1/hotel.jpg', 'https://api.aurevia.com/api/v1'),
    ).toBe('https://res.cloudinary.com/demo/image/upload/v1/hotel.jpg');
  });
});
