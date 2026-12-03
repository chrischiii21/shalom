import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { signToken } from '../src/lib/auth';
import { testConfig } from './helpers';

// These tests don't touch the database: health, routing, auth checks and input validation.
const app = createApp(testConfig);

describe('API basics (no database)', () => {
  it('answers the health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, service: 'setflow-api' });
  });

  it('returns 404 JSON for unknown endpoints', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('No such endpoint');
  });

  it('requires a token for church routes', async () => {
    const res = await request(app).get('/api/churches/64b7f0c2a1b2c3d4e5f60718/songs');
    expect(res.status).toBe(401);
  });

  it('rejects a forged token', async () => {
    const forged = signToken({ ...testConfig, JWT_SECRET: 'some-other-secret-value!!' }, '64b7f0c2a1b2c3d4e5f60718');
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('validates registration input before touching the database', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Ana', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    const paths = res.body.details.map((d: { path: string }) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['email', 'password']));
  });

  it('needs either a church name or an invite code', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ana', email: 'ana@example.com', password: 'longenough' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].message).toMatch(/churchName.*inviteCode/);
  });

  it('reports malformed JSON as a 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Request body is not valid JSON');
  });
});
