import { describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

describe('iris-api smoke tests', () => {
  it('returns ok on GET /health', async () => {
    const app = await buildApp();
    try {
      const response = await app.inject({ method: 'GET', url: '/health' });
      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body.status).toBe('ok');
      expect(body.service).toBe('iris-api');
    } finally {
      await app.close();
    }
  });

  it('rejects unauthenticated requests to /timeline and /me', async () => {
    const app = await buildApp();
    try {
      const timelineRes = await app.inject({
        method: 'GET',
        url: '/timeline?from=2026-03-01&to=2026-03-07',
      });
      expect(timelineRes.statusCode).toBe(401);

      const meRes = await app.inject({ method: 'GET', url: '/me' });
      expect(meRes.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });
});
