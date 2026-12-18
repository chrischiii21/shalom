import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { AMAZING_GRACE, testConfig } from './helpers';

/**
 * Full API flow against a real MongoDB.
 * By default this starts an in-memory MongoDB (downloaded on first run).
 * Set MONGODB_TEST_URI to use your own server instead, or SKIP_DB_TESTS=1 to skip.
 */
const skip = process.env.SKIP_DB_TESTS === '1';
const app = createApp(testConfig);

let memoryServer: MongoMemoryServer | undefined;

describe.skipIf(skip)('API with database', () => {
  beforeAll(async () => {
    let uri = process.env.MONGODB_TEST_URI;
    if (!uri) {
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri();
    }
    await mongoose.connect(uri, { dbName: `shalom-test-${Date.now()}` });
    await mongoose.syncIndexes();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    await memoryServer?.stop();
  });

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  let adminToken = '';
  let adminId = '';
  let churchId = '';
  let musicianToken = '';
  let musicianId = '';
  let inviteCode = '';
  let inviteId = '';
  let songId = '';

  it('registers a new church with its first admin', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Carlo',
      email: 'Carlo@Example.com',
      password: 'correct horse',
      churchName: 'Grace Fellowship Argao',
      location: 'Argao, Cebu',
    });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Carlo', email: 'carlo@example.com' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.memberships).toHaveLength(1);
    expect(res.body.memberships[0].roles).toEqual(['admin']);
    expect(res.body.memberships[0].church.name).toBe('Grace Fellowship Argao');
    adminToken = res.body.token;
    adminId = res.body.user.id;
    churchId = res.body.memberships[0].church.id;
  });

  it('refuses a second account with the same email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Other', email: 'carlo@example.com', password: 'longenough', churchName: 'Another' });
    expect(res.status).toBe(409);
  });

  it('logs in and returns the current user', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'carlo@example.com', password: 'nope' });
    expect(wrong.status).toBe(401);

    const ok = await request(app).post('/api/auth/login').send({ email: 'carlo@example.com', password: 'correct horse' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();

    const me = await request(app).get('/api/auth/me').set(auth(ok.body.token));
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(adminId);
  });

  it('lets the admin set branding', async () => {
    const res = await request(app)
      .patch(`/api/churches/${churchId}`)
      .set(auth(adminToken))
      .send({ brandColor: '#7c3aed', logoSquareUrl: 'https://example.com/logo.png', slideTheme: { fontSize: 56 } });
    expect(res.status).toBe(200);
    expect(res.body.church.brandColor).toBe('#7c3aed');
    expect(res.body.church.slideTheme).toMatchObject({ fontSize: 56, background: '#000000' });

    const bad = await request(app).patch(`/api/churches/${churchId}`).set(auth(adminToken)).send({ brandColor: 'purple' });
    expect(bad.status).toBe(400);
  });

  it('creates an invite and shows a branded preview', async () => {
    const res = await request(app)
      .post(`/api/churches/${churchId}/invites`)
      .set(auth(adminToken))
      .send({ roles: ['musician'] });
    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^http:\/\/localhost:5173\/join\//);
    inviteCode = res.body.invite.code;
    inviteId = res.body.invite.id;

    const preview = await request(app).get(`/api/invites/${inviteCode}`);
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ roles: ['musician'], usable: true });
    expect(preview.body.church).toMatchObject({ name: 'Grace Fellowship Argao', brandColor: '#7c3aed' });
  });

  it('lets a musician join with the invite code', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Bea', email: 'bea@example.com', password: 'guitar1234', inviteCode });
    expect(res.status).toBe(201);
    expect(res.body.memberships[0]).toMatchObject({ church: { id: churchId }, roles: ['musician'] });
    musicianToken = res.body.token;
    musicianId = res.body.user.id;

    const members = await request(app).get(`/api/churches/${churchId}/members`).set(auth(musicianToken));
    expect(members.status).toBe(200);
    expect(members.body.members.map((m: { user: { name: string } }) => m.user.name)).toEqual(['Bea', 'Carlo']);
  });

  it('keeps admin-only actions away from musicians', async () => {
    const invite = await request(app)
      .post(`/api/churches/${churchId}/invites`)
      .set(auth(musicianToken))
      .send({ roles: ['admin'] });
    expect(invite.status).toBe(403);

    const song = await request(app)
      .post(`/api/churches/${churchId}/songs`)
      .set(auth(musicianToken))
      .send({ title: 'X', originalKey: 'G', chordPro: '[G]Hi' });
    expect(song.status).toBe(403);
  });

  it('saves a song and works out its sections and flow', async () => {
    const res = await request(app)
      .post(`/api/churches/${churchId}/songs`)
      .set(auth(adminToken))
      .send({ title: 'Amazing Grace', artist: 'John Newton', originalKey: 'G', bpm: 72, timeSig: '3/4', chordPro: AMAZING_GRACE });
    expect(res.status).toBe(201);
    expect(res.body.song.sections).toEqual([
      { id: 'v1', label: 'Verse 1', type: 'verse' },
      { id: 'c1', label: 'Chorus', type: 'chorus' },
    ]);
    expect(res.body.song.defaultFlow).toEqual(['v1', 'c1']);
    songId = res.body.song.id;
  });

  it('rejects bad keys and flows that use missing sections', async () => {
    const badKey = await request(app)
      .post(`/api/churches/${churchId}/songs`)
      .set(auth(adminToken))
      .send({ title: 'X', originalKey: 'H', chordPro: '[G]Hi' });
    expect(badKey.status).toBe(400);

    const badFlow = await request(app)
      .patch(`/api/churches/${churchId}/songs/${songId}`)
      .set(auth(adminToken))
      .send({ defaultFlow: ['v1', 'b1'] });
    expect(badFlow.status).toBe(400);
    expect(badFlow.body.error).toContain('b1');
  });

  it('keeps the flow when the lyrics are edited', async () => {
    const flow = await request(app)
      .patch(`/api/churches/${churchId}/songs/${songId}`)
      .set(auth(adminToken))
      .send({ defaultFlow: ['v1', 'c1', 'c1'] });
    expect(flow.status).toBe(200);

    const edit = await request(app)
      .patch(`/api/churches/${churchId}/songs/${songId}`)
      .set(auth(adminToken))
      .send({ chordPro: AMAZING_GRACE.replace('sweet the', 'sweet that') });
    expect(edit.status).toBe(200);
    expect(edit.body.song.defaultFlow).toEqual(['v1', 'c1', 'c1']);
  });

  it('lists and searches songs for any member', async () => {
    const all = await request(app).get(`/api/churches/${churchId}/songs`).set(auth(musicianToken));
    expect(all.status).toBe(200);
    expect(all.body.songs).toHaveLength(1);
    expect(all.body.songs[0].chordPro).toBeUndefined();

    const full = await request(app).get(`/api/churches/${churchId}/songs?full=1`).set(auth(musicianToken));
    expect(full.body.songs[0].chordPro).toContain('[G]');

    const hit = await request(app).get(`/api/churches/${churchId}/songs?q=newton`).set(auth(musicianToken));
    expect(hit.body.songs).toHaveLength(1);
    const miss = await request(app).get(`/api/churches/${churchId}/songs?q=(oceans`).set(auth(musicianToken));
    expect(miss.status).toBe(200);
    expect(miss.body.songs).toHaveLength(0);

    const one = await request(app).get(`/api/churches/${churchId}/songs/${songId}`).set(auth(musicianToken));
    expect(one.body.song.chordPro).toContain('sweet that');
  });

  it('converts a pasted chords-above-lyrics sheet', async () => {
    const res = await request(app)
      .post(`/api/churches/${churchId}/songs/convert`)
      .set(auth(adminToken))
      .send({ text: 'Chorus\nG       C\nI once was lost' });
    expect(res.status).toBe(200);
    expect(res.body.chordPro).toBe('Chorus\n[G]I once w[C]as lost\n');
    expect(res.body.sections).toEqual([{ id: 'c1', label: 'Chorus', type: 'chorus' }]);
  });

  let serviceId = '';

  it('plans a service and builds its lineup', async () => {
    const created = await request(app)
      .post(`/api/churches/${churchId}/services`)
      .set(auth(adminToken))
      .send({ date: '2099-01-04', title: 'Sunday Service' });
    expect(created.status).toBe(201);
    serviceId = created.body.service.id;

    const denied = await request(app)
      .put(`/api/churches/${churchId}/services/${serviceId}/lineup`)
      .set(auth(musicianToken))
      .send({ entries: [] });
    expect(denied.status).toBe(403);

    const badFlow = await request(app)
      .put(`/api/churches/${churchId}/services/${serviceId}/lineup`)
      .set(auth(adminToken))
      .send({ entries: [{ songId, key: 'A', flow: ['v1', 'b9'] }] });
    expect(badFlow.status).toBe(400);

    const saved = await request(app)
      .put(`/api/churches/${churchId}/services/${serviceId}/lineup`)
      .set(auth(adminToken))
      .send({ entries: [{ songId, key: 'A' }], status: 'submitted', notes: 'Pray first' });
    expect(saved.status).toBe(200);
    expect(saved.body.lineup.status).toBe('submitted');
    expect(saved.body.lineup.entries[0].flow).toEqual(['v1', 'c1', 'c1']);
  });

  it('gives musicians the lineup with full songs', async () => {
    const res = await request(app).get(`/api/churches/${churchId}/services/${serviceId}`).set(auth(musicianToken));
    expect(res.status).toBe(200);
    expect(res.body.service.order).toHaveLength(1);
    expect(res.body.lineup.leader.name).toBe('Carlo');
    expect(res.body.songs[0].chordPro).toContain('[G]');

    const list = await request(app).get(`/api/churches/${churchId}/services`).set(auth(musicianToken));
    expect(list.body.services[0].lineup).toEqual({ status: 'submitted', songCount: 1 });
  });

  it('copies a lineup to a new service', async () => {
    const res = await request(app)
      .post(`/api/churches/${churchId}/services`)
      .set(auth(adminToken))
      .send({ date: '2099-01-11', copyLineupFrom: serviceId });
    expect(res.status).toBe(201);
    const copy = await request(app).get(`/api/churches/${churchId}/services/${res.body.service.id}`).set(auth(adminToken));
    expect(copy.body.lineup.status).toBe('draft');
    expect(copy.body.lineup.entries[0].key).toBe('A');
  });

  it('lets the operator add announcements, reorder and mark a sync', async () => {
    const ann = await request(app)
      .put(`/api/churches/${churchId}/services/${serviceId}/announcements`)
      .set(auth(adminToken))
      .send({ slides: [{ title: 'Welcome', body: 'Coffee after the service' }] });
    expect(ann.status).toBe(200);

    const detail = await request(app).get(`/api/churches/${churchId}/services/${serviceId}`).set(auth(adminToken));
    expect(detail.body.announcement.slides[0].title).toBe('Welcome');
    expect(detail.body.service.order.map((o: { kind: string }) => o.kind)).toEqual(['announcement', 'lineup']);
    expect(detail.body.changedAt).toBeTruthy();

    const reversed = [...detail.body.service.order].reverse();
    const order = await request(app)
      .put(`/api/churches/${churchId}/services/${serviceId}/order`)
      .set(auth(adminToken))
      .send({ order: reversed });
    expect(order.body.service.order[0].kind).toBe('lineup');

    const foreign = await request(app)
      .put(`/api/churches/${churchId}/services/${serviceId}/order`)
      .set(auth(adminToken))
      .send({ order: [{ kind: 'lineup', refId: songId }] });
    expect(foreign.status).toBe(400);

    const before = await request(app).get(`/api/churches/${churchId}/services/${serviceId}`).set(auth(adminToken));
    const synced = await request(app).post(`/api/churches/${churchId}/services/${serviceId}/synced`).set(auth(adminToken));
    expect(synced.status).toBe(204);
    const after = await request(app).get(`/api/churches/${churchId}/services/${serviceId}`).set(auth(adminToken));
    expect(after.body.service.syncedAt).toBeTruthy();
    expect(after.body.changedAt).toBe(before.body.changedAt);
  });

  it('saves a verse sermon, previews slides and refuses uploads it cannot convert', async () => {
    // A stand-in "Bible" with placeholder text: John is book 42.
    const bibleDir = mkdtempSync(join(tmpdir(), 'shalom-bible-'));
    const books = Array.from({ length: 66 }, () => ({ name: '', chapters: [] as string[][] }));
    books[42] = { name: 'John', chapters: [[], [], Array.from({ length: 20 }, (_, v) => `Placeholder 3:${v + 1}`)] };
    writeFileSync(join(bibleDir, 'kjv.json'), JSON.stringify({ translation: 'kjv', books }));
    const pastorApp = createApp({
      ...testConfig,
      BIBLE_DIR: bibleDir,
      UPLOAD_DIR: mkdtempSync(join(tmpdir(), 'shalom-uploads-')),
      SOFFICE_PATH: 'shalom-missing-soffice',
      PDFTOPPM_PATH: 'shalom-missing-pdftoppm',
    });
    const base = `/api/churches/${churchId}/services/${serviceId}/sermon`;

    const preview = await request(pastorApp).get('/api/bible/passage?ref=Juan 3:16-17&t=kjv,ceb1917').set(auth(adminToken));
    expect(preview.status).toBe(200);
    expect(preview.body.slides).toHaveLength(2);
    expect(preview.body.missing).toEqual(['ceb1917']);

    const musician = await request(pastorApp).put(base).set(auth(musicianToken)).send({ mode: 'verses', verses: [] });
    expect(musician.status).toBe(403);

    const badRef = await request(pastorApp).put(base).set(auth(adminToken)).send({ mode: 'verses', verses: [{ ref: 'hello', translations: ['kjv'] }] });
    expect(badRef.status).toBe(400);

    const saved = await request(pastorApp)
      .put(base)
      .set(auth(adminToken))
      .send({ title: 'God so loved', speaker: 'Ptr. Carlo', mode: 'verses', verses: [{ ref: 'Juan 3:16', translations: ['kjv'] }], mainPoints: ['Love gives'], status: 'submitted' });
    expect(saved.status).toBe(200);
    expect(saved.body.sermon.status).toBe('submitted');

    const got = await request(pastorApp).get(base).set(auth(musicianToken));
    expect(got.body.sermon.title).toBe('God so loved');
    expect(got.body.syncedAt).toBeTruthy();

    const service = await request(pastorApp).get(`/api/churches/${churchId}/services/${serviceId}`).set(auth(adminToken));
    expect(service.body.service.order.map((o: { kind: string }) => o.kind)).toContain('sermon');
    expect(service.body.sermon.verses[0].ref).toBe('Juan 3:16');

    const wrongType = await request(pastorApp).post(`${base}/upload?name=notes.docx`).set(auth(adminToken)).set('Content-Type', 'application/octet-stream').send(Buffer.from('x'));
    expect(wrongType.status).toBe(400);
    const noTools = await request(pastorApp).post(`${base}/upload?name=sermon.pdf`).set(auth(adminToken)).set('Content-Type', 'application/pdf').send(Buffer.from('%PDF-1.4'));
    expect(noTools.status).toBe(503);
    expect(noTools.body.error).toContain('LibreOffice');
  });

  it('adds the public-domain starter hymns once', async () => {
    const first = await request(app).post(`/api/churches/${churchId}/songs/starter`).set(auth(adminToken));
    expect(first.status).toBe(201);
    // Amazing Grace is already in this library, so it is skipped.
    expect(first.body.added).not.toContain('Amazing Grace');
    expect(first.body.added.length).toBeGreaterThan(5);
    const again = await request(app).post(`/api/churches/${churchId}/songs/starter`).set(auth(adminToken));
    expect(again.body.added).toEqual([]);
    const denied = await request(app).post(`/api/churches/${churchId}/songs/starter`).set(auth(musicianToken));
    expect(denied.status).toBe(403);
  });

  it('runs a team feed with likes, comments and author-only deletes', async () => {
    const posts = `/api/churches/${churchId}/posts`;
    const empty = await request(app).post(posts).set(auth(musicianToken)).send({ body: '   ' });
    expect(empty.status).toBe(400);

    const created = await request(app).post(posts).set(auth(musicianToken)).send({ body: 'Practice at 6 on Saturday' });
    expect(created.status).toBe(201);
    expect(created.body.post).toMatchObject({ author: { id: musicianId, name: 'Bea' }, likeCount: 0, liked: false, comments: [] });
    const postId = created.body.post.id;

    const liked = await request(app).post(`${posts}/${postId}/like`).set(auth(adminToken));
    expect(liked.body.post).toMatchObject({ likeCount: 1, liked: true });
    const unliked = await request(app).post(`${posts}/${postId}/like`).set(auth(adminToken));
    expect(unliked.body.post).toMatchObject({ likeCount: 0, liked: false });

    const commented = await request(app).post(`${posts}/${postId}/comments`).set(auth(adminToken)).send({ body: 'See you there' });
    expect(commented.status).toBe(201);
    expect(commented.body.post.comments).toMatchObject([{ author: { id: adminId, name: 'Carlo' }, body: 'See you there' }]);

    const adminPost = await request(app).post(posts).set(auth(adminToken)).send({ body: 'Welcome, team' });
    const list = await request(app).get(posts).set(auth(musicianToken));
    expect(list.status).toBe(200);
    expect(list.body.posts.map((p: { body: string }) => p.body)).toEqual(['Welcome, team', 'Practice at 6 on Saturday']);

    const notMine = await request(app).delete(`${posts}/${adminPost.body.post.id}`).set(auth(musicianToken));
    expect(notMine.status).toBe(403);
    const byAdmin = await request(app).delete(`${posts}/${postId}`).set(auth(adminToken));
    expect(byAdmin.status).toBe(204);
    const missing = await request(app).post(`${posts}/${postId}/like`).set(auth(musicianToken));
    expect(missing.status).toBe(404);
  });

  it('hides a church from people who are not members', async () => {
    const outsider = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Dan', email: 'dan@example.com', password: 'longenough', churchName: 'Other Church' });
    const res = await request(app).get(`/api/churches/${churchId}/songs`).set(auth(outsider.body.token));
    expect(res.status).toBe(404);
    const feed = await request(app).get(`/api/churches/${churchId}/posts`).set(auth(outsider.body.token));
    expect(feed.status).toBe(404);
  });

  it('never leaves a church without an admin', async () => {
    const demoteSelf = await request(app)
      .patch(`/api/churches/${churchId}/members/${adminId}`)
      .set(auth(adminToken))
      .send({ roles: ['leader'] });
    expect(demoteSelf.status).toBe(409);

    const promote = await request(app)
      .patch(`/api/churches/${churchId}/members/${musicianId}`)
      .set(auth(adminToken))
      .send({ roles: ['admin', 'musician'] });
    expect(promote.status).toBe(200);

    const nowAllowed = await request(app)
      .patch(`/api/churches/${churchId}/members/${adminId}`)
      .set(auth(adminToken))
      .send({ roles: ['leader'] });
    expect(nowAllowed.status).toBe(200);
  });

  it('stops revoked invites from working', async () => {
    const revoke = await request(app).delete(`/api/churches/${churchId}/invites/${inviteId}`).set(auth(musicianToken));
    expect(revoke.status).toBe(204);

    const preview = await request(app).get(`/api/invites/${inviteCode}`);
    expect(preview.body.usable).toBe(false);

    const join = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eli', email: 'eli@example.com', password: 'longenough', inviteCode });
    expect(join.status).toBe(400);
  });

  it('deletes a song', async () => {
    const del = await request(app).delete(`/api/churches/${churchId}/songs/${songId}`).set(auth(musicianToken));
    expect(del.status).toBe(204);
    const gone = await request(app).get(`/api/churches/${churchId}/songs/${songId}`).set(auth(musicianToken));
    expect(gone.status).toBe(404);
  });
});
