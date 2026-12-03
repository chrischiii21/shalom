import { chordsOverLyricsToChordPro, defaultFlow, parseChordPro } from '@setflow/shared';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors';
import { STARTER_HYMNS } from '../lib/hymns';
import { escapeRegex, keySchema } from '../lib/validation';
import { requireRole } from '../middleware/auth';
import { Song } from '../models';

const SongInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional(),
  originalKey: keySchema,
  bpm: z.number().int().min(20).max(300).optional(),
  timeSig: z.string().trim().regex(/^\d{1,2}\/\d{1,2}$/, 'Use a time signature like 4/4 or 6/8').optional(),
  chordPro: z.string().min(1).max(50_000),
  defaultFlow: z.array(z.string().trim().min(1)).max(100).optional(),
  ccliNumber: z.string().trim().max(32).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

const SongUpdateSchema = SongInputSchema.partial().strict();

const ConvertSchema = z.object({ text: z.string().min(1).max(50_000) });

/** Parse the ChordPro and work out the section summaries and the song flow to store. */
function deriveSongStructure(chordPro: string, requestedFlow?: string[], previousFlow: string[] = []) {
  const sheet = parseChordPro(chordPro);
  if (sheet.sections.length === 0) throw badRequest('The song has no lyrics or chords yet');
  const sections = sheet.sections.map(({ id, label, type }) => ({ id, label, type }));
  const ids = new Set(sections.map((section) => section.id));

  if (requestedFlow) {
    const unknown = requestedFlow.filter((id) => !ids.has(id));
    if (unknown.length > 0) {
      throw badRequest(`The flow uses sections the song doesn't have: ${unknown.join(', ')}`, {
        available: [...ids],
      });
    }
    return { sections, defaultFlow: requestedFlow };
  }
  // Keep the previous flow where it still fits the edited song; otherwise use written order.
  const kept = previousFlow.filter((id) => ids.has(id));
  return { sections, defaultFlow: kept.length > 0 ? kept : defaultFlow(sheet) };
}

/** Routes under /api/churches/:churchId/songs. */
export function songsRouter(): Router {
  const router = Router({ mergeParams: true });
  const canEdit = requireRole('leader');

  router.get('/', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter: Record<string, unknown> = { churchId: req.membership!.churchId };
    if (q) {
      const pattern = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: pattern }, { artist: pattern }, { tags: pattern }];
    }
    // ?full=1 includes lyrics and chords: the projector console downloads the whole library to search offline.
    const full = req.query.full === '1';
    const songs = await Song.find(filter).select(full ? {} : { chordPro: 0 }).sort({ title: 1 }).limit(full ? 2000 : 500);
    res.json({ songs: songs.map((song) => song.toJSON()) });
  });

  // Paste a chords-above-lyrics sheet, get ChordPro back to review before saving.
  router.post('/convert', canEdit, async (req, res) => {
    const { text } = ConvertSchema.parse(req.body);
    const chordPro = chordsOverLyricsToChordPro(text);
    const sheet = parseChordPro(chordPro);
    res.json({
      chordPro,
      meta: sheet.meta,
      sections: sheet.sections.map(({ id, label, type }) => ({ id, label, type })),
    });
  });

  // Add the public-domain starter hymns the library doesn't have yet (matched by title).
  router.post('/starter', canEdit, async (req, res) => {
    const churchId = req.membership!.churchId;
    const existing = await Song.find({ churchId }).select('title');
    const titles = new Set(existing.map((song) => song.title.toLowerCase()));
    const missing = STARTER_HYMNS.filter((hymn) => !titles.has(hymn.title.toLowerCase()));
    await Song.insertMany(
      missing.map((hymn) => ({
        ...hymn,
        ...deriveSongStructure(hymn.chordPro),
        tags: ['hymn', 'public domain'],
        churchId,
        createdBy: req.membership!.userId,
        updatedBy: req.membership!.userId,
      })),
    );
    res.status(201).json({ added: missing.map((hymn) => hymn.title) });
  });

  router.post('/', canEdit, async (req, res) => {
    const input = SongInputSchema.parse(req.body);
    const structure = deriveSongStructure(input.chordPro, input.defaultFlow);
    const song = await Song.create({
      ...input,
      ...structure,
      churchId: req.membership!.churchId,
      createdBy: req.membership!.userId,
      updatedBy: req.membership!.userId,
    });
    res.status(201).json({ song: song.toJSON() });
  });

  router.get('/:songId', async (req, res) => {
    const song = await findSong(req.membership!.churchId, req.params.songId);
    res.json({ song: song.toJSON() });
  });

  router.patch('/:songId', canEdit, async (req, res) => {
    const input = SongUpdateSchema.parse(req.body);
    const song = await findSong(req.membership!.churchId, req.params.songId);
    const { defaultFlow: requestedFlow, ...fields } = input;
    song.set(fields);
    if (input.chordPro !== undefined || requestedFlow !== undefined) {
      const structure = deriveSongStructure(song.chordPro, requestedFlow, song.defaultFlow);
      song.set(structure);
    }
    song.updatedBy = req.membership!.userId;
    await song.save();
    res.json({ song: song.toJSON() });
  });

  router.delete('/:songId', canEdit, async (req, res) => {
    const song = await findSong(req.membership!.churchId, req.params.songId);
    await song.deleteOne();
    res.status(204).end();
  });

  return router;
}

async function findSong(churchId: mongoose.Types.ObjectId, songId: unknown) {
  if (typeof songId !== 'string' || !mongoose.isValidObjectId(songId)) throw notFound('Song not found');
  const song = await Song.findOne({ _id: songId, churchId });
  if (!song) throw notFound('Song not found');
  return song;
}
