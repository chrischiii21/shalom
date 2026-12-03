import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { testConfig } from './helpers';

const TOKEN = 'x'.repeat(40);
const UPDATES_DIR = mkdtempSync(join(tmpdir(), 'shalom-updates-'));
const app = createApp({ ...testConfig, UPDATES_DIR, UPDATE_UPLOAD_TOKEN: TOKEN });

const put = (file: string, token = TOKEN) =>
  request(app)
    .put(`/api/updates/${file}`)
    .set('Authorization', `Bearer ${token}`)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.from('version: 1.2.3\n'));

describe('console update uploads', () => {
  it('stores an upload and serves it at /updates without caching latest.yml', async () => {
    expect((await put('latest.yml')).status).toBe(204);
    expect(readFileSync(join(UPDATES_DIR, 'latest.yml'), 'utf8')).toBe('version: 1.2.3\n');
    const res = await request(app).get('/updates/latest.yml');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('redirects /api/updates/download to the latest installer', async () => {
    await request(app)
      .put('/api/updates/latest.yml')
      .set('Authorization', `Bearer ${TOKEN}`)
      .set('Content-Type', 'application/octet-stream')
      .send(Buffer.from('version: 1.2.3\npath: Shalom-Console-Setup-1.2.3.exe\n'));
    const res = await request(app).get('/api/updates/download');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/updates/Shalom-Console-Setup-1.2.3.exe');
  });

  it('rejects a wrong token', async () => {
    expect((await put('latest.yml', 'y'.repeat(40))).status).toBe(401);
  });

  it('rejects other file types and path tricks', async () => {
    expect((await put('evil.js')).status).toBe(400);
    expect((await put('..%2Fapp.yml')).status).toBe(400);
  });

  it('is switched off without a token configured', async () => {
    const off = createApp({ ...testConfig, UPDATES_DIR });
    const res = await request(off).put('/api/updates/latest.yml').set('Authorization', 'Bearer ').send('x');
    expect(res.status).toBe(404);
  });
});
