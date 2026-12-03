import { timingSafeEqual } from 'node:crypto';
import { createWriteStream, mkdirSync, readFileSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Router } from 'express';
import type { Config } from '../config';
import { badRequest, notFound, unauthorized } from '../lib/errors';

// Console installers and electron-updater's latest.yml, uploaded by CI and served publicly at /updates.
const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(exe|blockmap|yml)$/;

function tokenMatches(header: string | undefined, token: string): boolean {
  const given = Buffer.from(header?.replace(/^Bearer /, '') ?? '');
  const expected = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function updatesRouter(config: Config): Router {
  const router = Router();

  // A stable "download the console" link: redirects to the installer named in latest.yml.
  router.get('/download', (_req, res) => {
    let yml = '';
    try {
      yml = readFileSync(resolve(config.UPDATES_DIR, 'latest.yml'), 'utf8');
    } catch {}
    const file = /^path:\s*(\S+)\s*$/m.exec(yml)?.[1];
    if (!file || !FILE_NAME.test(file)) throw notFound('No console release yet');
    res.redirect(302, `/updates/${file}`);
  });

  router.put('/:file', async (req, res) => {
    // No token configured: uploads are switched off.
    if (!config.UPDATE_UPLOAD_TOKEN) throw notFound('No such endpoint');
    if (!tokenMatches(req.get('authorization'), config.UPDATE_UPLOAD_TOKEN)) throw unauthorized('Wrong upload token');
    const file = req.params.file;
    if (!FILE_NAME.test(file)) throw badRequest('Only .exe, .blockmap and .yml files can be uploaded');

    const dir = resolve(config.UPDATES_DIR);
    mkdirSync(dir, { recursive: true });
    // Write to a temp file first so consoles never download a half-written file.
    const tmp = resolve(dir, `.${file}.uploading`);
    await pipeline(req, createWriteStream(tmp));
    renameSync(tmp, resolve(dir, file));
    res.status(204).end();
  });

  return router;
}
