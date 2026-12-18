import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { corsOrigins, type Config } from './config';
import { errorHandler, notFoundHandler } from './lib/errors';
import { loadMembership, requireAuth } from './middleware/auth';
import { authRouter } from './routes/auth';
import { churchRouter } from './routes/churches';
import { invitesRouter } from './routes/invites';
import { postsRouter } from './routes/posts';
import { servicesRouter } from './routes/services';
import { sermonRouter } from './routes/sermons';
import { bibleRouter } from './routes/bible';
import { songsRouter } from './routes/songs';
import { updatesRouter } from './routes/updates';

export function createApp(config: Config): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: corsOrigins(config) }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'shalom-api' });
  });

  app.use('/api/auth', authRouter(config));
  app.use('/api/invites', invitesRouter(config));
  app.use('/api/bible', bibleRouter(config));
  // Sermon files and converted slides. Folder names are random, so links can't be guessed.
  app.use('/uploads', helmet.crossOriginResourcePolicy({ policy: 'cross-origin' }), express.static(config.UPLOAD_DIR, { maxAge: '30d', immutable: true }));
  // Console auto-updates: latest.yml must never be cached, installers are versioned.
  app.use('/api/updates', updatesRouter(config));
  app.use(
    '/updates',
    express.static(config.UPDATES_DIR, {
      setHeaders: (res, file) => res.setHeader('Cache-Control', file.endsWith('.yml') ? 'no-cache' : 'public, max-age=31536000, immutable'),
    }),
  );

  // Everything about one church: the caller must be a member.
  const church = '/api/churches/:churchId';
  app.use(church, requireAuth(config), loadMembership);
  app.use(`${church}/songs`, songsRouter());
  app.use(`${church}/services/:serviceId/sermon`, sermonRouter(config));
  app.use(`${church}/services`, servicesRouter());
  app.use(`${church}/posts`, postsRouter());
  app.use(church, churchRouter(config));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
