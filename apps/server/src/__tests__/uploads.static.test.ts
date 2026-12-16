import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import path from 'path';
import fs from 'fs';

// Set test env before importing app
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.CORS_ORIGINS = 'http://localhost:5173,http://localhost:5174';

import app from '../app.js';

describe('Local Media Uploads Static Serving & Access Control', () => {
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  const testSubDir = path.join(uploadsDir, 'test-assets');
  const testFilePath = path.join(testSubDir, 'test-image.txt');
  const testFileContent = 'aurevia-media-static-test-payload';

  beforeAll(async () => {
    await fs.promises.mkdir(testSubDir, { recursive: true });
    await fs.promises.writeFile(testFilePath, testFileContent, 'utf-8');
  });

  afterAll(async () => {
    try {
      if (fs.existsSync(testFilePath)) {
        await fs.promises.unlink(testFilePath);
      }
      if (fs.existsSync(testSubDir)) {
        await fs.promises.rmdir(testSubDir);
      }
    } catch {
      // Ignore cleanup error in test tear-down
    }
  });

  it('GET /uploads/test-assets/test-image.txt serves existing local file with 200 OK', async () => {
    const res = await request(app)
      .get('/uploads/test-assets/test-image.txt')
      .expect(200);

    expect(res.text).toBe(testFileContent);
    // Verify cross-origin resource policy allows loading from client/admin ports
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('GET /uploads/non-existent.jpg returns 404 Not Found error', async () => {
    const res = await request(app)
      .get('/uploads/non-existent-image-file-12345.jpg')
      .expect(404);

    expect(res.body.success).toBe(false);
  });

  it('prevents directory traversal attacks via /uploads/../', async () => {
    const res = await request(app)
      .get('/uploads/../package.json');

    // Either 404 or 403, must NOT expose package.json
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(res.text).not.toContain('"name": "@aurevia/server"');
  });
});
