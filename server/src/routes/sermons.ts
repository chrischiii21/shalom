import { isTranslationCode, parseRef } from '@setflow/shared';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import express, { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import type { Config } from '../config';
import { convertToSlides } from '../lib/convert';
import { badRequest, notFound } from '../lib/errors';
import { hexColorSchema, urlOrEmptySchema } from '../lib/validation';
import { requireRole } from '../middleware/auth';
import { Sermon, Service } from '../models';

const DeckSlideSchema = z.object({
  id: z.string().trim().min(1).max(64),
  layout: z.enum(['title', 'content', 'two-column', 'scripture', 'quote', 'image']),
  title: z.string().trim().max(240).optional(),
  subtitle: z.string().trim().max(240).optional(),
  body: z.string().trim().max(2000).optional(),
  bullets: z.array(z.string().trim().max(300)).max(12).optional(),
  secondaryTitle: z.string().trim().max(240).optional(),
  secondaryBody: z.string().trim().max(2000).optional(),
  verseRef: z.string().trim().max(100).optional(),
  translations: z.array(z.string().refine(isTranslationCode, 'Unknown translation')).max(2).optional(),
  imageUrl: urlOrEmptySchema.optional(),
  background: z.string().trim().max(500).optional(),
  textColor: hexColorSchema.optional(),
  align: z.enum(['left', 'center']).optional(),
  notes: z.string().trim().max(2000).optional(),
});

const SermonSchema = z.object({
  title: z.string().trim().max(200).optional(),
  speaker: z.string().trim().max(100).optional(),
  mode: z.enum(['deck', 'slides', 'verses']),
  deckSlides: z.array(DeckSlideSchema).max(100).default([]),
  verses: z
    .array(
      z.object({
        ref: z.string().trim().min(1).max(100).refine((ref) => parseRef(ref)?.verses.length, 'Write references like Juan 3:16 or Roma 8:28-30'),
        translations: z.array(z.string().refine(isTranslationCode, 'Unknown translation')).min(1, 'Pick at least one translation').max(2, 'Pick at most two translations'),
      }),
    )
    .max(50)
    .default([]),
  mainPoints: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
  status: z.enum(['draft', 'submitted']).optional(),
});

const UPLOAD_TYPES = new Set(['.pptx', '.ppt', '.odp', '.pdf']);
const IMAGE_TYPES = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);

/** Routes under /api/churches/:churchId/services/:serviceId/sermon. */
export function sermonRouter(config: Config): Router {
  const router = Router({ mergeParams: true });
  const canPreach = requireRole('pastor');

  async function load(req: express.Request) {
    const { serviceId } = req.params as { serviceId?: string };
    if (!serviceId || !mongoose.isValidObjectId(serviceId)) throw notFound('Service not found');
    const service = await Service.findOne({ _id: serviceId, churchId: req.membership!.churchId });
    if (!service) throw notFound('Service not found');
    const sermon = await Sermon.findOne({ serviceId: service._id, churchId: service.churchId });
    return { service, sermon };
  }

  async function getOrCreate(req: express.Request, mode: 'deck' | 'slides' | 'verses') {
    const { service, sermon } = await load(req);
    if (sermon) return { service, sermon };
    const created = new Sermon({ churchId: service.churchId, serviceId: service._id, pastorId: req.membership!.userId, mode });
    service.order.push({ kind: 'sermon', refId: created._id });
    await service.save();
    return { service, sermon: created };
  }

  // The sermon, and when the console last synced the service (so the pastor can see it arrived).
  router.get('/', async (req, res) => {
    const { service, sermon } = await load(req);
    res.json({ sermon: sermon?.toJSON() ?? null, syncedAt: service.syncedAt ?? null });
  });

  router.put('/', canPreach, async (req, res) => {
    const input = SermonSchema.parse(req.body);
    if (input.status === 'submitted' && input.mode === 'verses' && input.verses.length === 0 && input.mainPoints.length === 0) {
      throw badRequest('Add at least one verse before submitting');
    }
    if (input.status === 'submitted' && input.mode === 'deck' && input.deckSlides.length === 0) {
      throw badRequest('Add at least one slide to your presentation before submitting');
    }
    for (const slide of input.deckSlides) {
      if (slide.layout === 'scripture' && slide.verseRef && !parseRef(slide.verseRef)?.verses.length) {
        throw badRequest(`Check verse reference "${slide.verseRef}". Write references like Juan 3:16 or Roma 8:28-30`);
      }
    }
    const { sermon } = await getOrCreate(req, input.mode);
    if (input.status === 'submitted' && input.mode === 'slides' && sermon.slideImages.length === 0) {
      throw badRequest('Upload your slides before submitting');
    }
    sermon.set({ ...input, pastorId: sermon.pastorId ?? req.membership!.userId });
    await sermon.save();
    res.json({ sermon: sermon.toJSON() });
  });

  // Upload a single image for a custom deck slide: POST .../sermon/slide-image?name=photo.png
  router.post('/slide-image', canPreach, express.raw({ type: () => true, limit: '15mb' }), async (req, res) => {
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const ext = extname(name).toLowerCase();
    if (!IMAGE_TYPES.has(ext)) throw badRequest('Upload a PNG, JPG, WebP, GIF or SVG image');
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw badRequest('The image file is empty');
    await load(req);

    const folder = randomBytes(12).toString('hex');
    const dir = resolve(config.UPLOAD_DIR, folder);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, `slide${ext}`), req.body);
    res.json({ url: `/uploads/${folder}/slide${ext}` });
  });

  // Upload a .pptx or PDF as the raw request body: POST …/sermon/upload?name=Sermon.pptx
  router.post('/upload', canPreach, express.raw({ type: () => true, limit: '60mb' }), async (req, res) => {
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const ext = extname(name).toLowerCase();
    if (!UPLOAD_TYPES.has(ext)) throw badRequest('Upload a PowerPoint (.pptx) or PDF file');
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw badRequest('The file is empty');

    // A random folder per upload: URLs can't be guessed, and a new upload gets new URLs (the console re-downloads).
    const folder = randomBytes(12).toString('hex');
    const dir = resolve(config.UPLOAD_DIR, folder);
    await mkdir(dir, { recursive: true });
    const original = join(dir, `original${ext}`);
    await writeFile(original, req.body);
    const slides = await convertToSlides(config, original, dir);
    if (slides.length === 0) throw badRequest('That file has no slides');

    const { sermon } = await getOrCreate(req, 'slides');
    sermon.set({
      mode: 'slides',
      originalFileUrl: `/uploads/${folder}/original${ext}`,
      slideImages: slides.map((file) => `/uploads/${folder}/${file}`),
    });
    await sermon.save();
    res.json({ sermon: sermon.toJSON() });
  });

  return router;
}
