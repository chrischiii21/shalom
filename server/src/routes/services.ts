import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { badRequest, notFound } from '../lib/errors';
import { keySchema } from '../lib/validation';
import { requireRole } from '../middleware/auth';
import { Announcement, Lineup, Membership, Sermon, Service, Song, User } from '../models';

const dateSchema = z.coerce.date({ invalid_type_error: 'Use a date like 2026-12-06' });
const objectIdSchema = z.string().refine((id) => mongoose.isValidObjectId(id), 'Invalid id');

const CreateServiceSchema = z.object({
  date: dateSchema,
  title: z.string().trim().min(1).max(150).optional(),
  /** Copy the lineup of an earlier service (core flow step 6). */
  copyLineupFrom: objectIdSchema.optional(),
});

const UpdateServiceSchema = z
  .object({
    date: dateSchema,
    title: z.string().trim().min(1).max(150),
    status: z.enum(['planning', 'ready', 'live', 'archived']),
  })
  .partial()
  .strict();

const LineupSchema = z.object({
  leaderId: objectIdSchema.nullable().optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(['draft', 'submitted']).optional(),
  entries: z
    .array(
      z.object({
        songId: objectIdSchema,
        key: keySchema,
        flow: z.array(z.string().trim().min(1)).max(100).optional(),
        notes: z.string().trim().max(1000).optional(),
      }),
    )
    .max(30),
});

const AnnouncementsSchema = z.object({
  slides: z
    .array(z.object({ title: z.string().trim().max(200).default(''), body: z.string().trim().max(2000).default('') }))
    .max(50),
});

const OrderSchema = z.object({
  order: z.array(z.object({ kind: z.enum(['lineup', 'sermon', 'announcement']), refId: objectIdSchema })).max(20),
});

/** Routes under /api/churches/:churchId/services. */
export function servicesRouter(): Router {
  const router = Router({ mergeParams: true });
  const canPlan = requireRole('leader');
  const canCreateService = requireRole('leader', 'pastor');

  /** Return the next 4 upcoming Sundays (including today when Sunday) at UTC midnight. */
  function upcomingSundayDates(from: Date): Date[] {
    const daysUntilSunday = (7 - from.getUTCDay()) % 7;
    return [0, 1, 2, 3].map((week) => {
      const d = new Date(from);
      d.setUTCDate(from.getUTCDate() + daysUntilSunday + week * 7);
      return d;
    });
  }

  // Upcoming services by default; ?past=1 for earlier ones.
  // Auto-ensures a blank default Sunday service for the next 4 upcoming Sundays unless only far-future test services exist.
  router.get('/', async (req, res) => {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);
    const churchId = req.membership!.churchId;
    const past = req.query.past === '1';
    let services = await Service.find({
      churchId,
      date: past ? { $lt: startOfToday } : { $gte: startOfToday },
    })
      .sort({ date: past ? -1 : 1 })
      .limit(50);

    if (!past) {
      const sixtyDaysOut = startOfToday.getTime() + 60 * 24 * 60 * 60 * 1000;
      const shouldSeed = services.length === 0 || services.some((s) => s.date.getTime() <= sixtyDaysOut);
      if (shouldSeed) {
        const existingDays = new Set(services.map((s) => s.date.toISOString().slice(0, 10)));
        const missing = upcomingSundayDates(startOfToday).filter((d) => !existingDays.has(d.toISOString().slice(0, 10)));
        if (missing.length > 0) {
          await Service.insertMany(
            missing.map((date) => ({ churchId, date, title: 'Sunday Service', status: 'planning' })),
          );
          services = await Service.find({ churchId, date: { $gte: startOfToday } })
            .sort({ date: 1 })
            .limit(50);
        }
      }
    }

    const serviceIds = services.map((s) => s._id);
    const [lineups, sermons] = await Promise.all([
      Lineup.find({ serviceId: { $in: serviceIds } }).select('serviceId status entries'),
      Sermon.find({ serviceId: { $in: serviceIds } }).select('serviceId status mode deckSlides slideImages verses mainPoints'),
    ]);
    const lineupByService = new Map(lineups.map((l) => [String(l.serviceId), l]));
    const sermonByService = new Map(sermons.map((s) => [String(s.serviceId), s]));

    res.json({
      services: services.map((service) => {
        const lineup = lineupByService.get(service.id);
        const sermon = sermonByService.get(service.id);
        const hasSermonContent = Boolean(
          sermon &&
            ((sermon.deckSlides?.length ?? 0) > 0 ||
              (sermon.slideImages?.length ?? 0) > 0 ||
              (sermon.verses?.length ?? 0) > 0 ||
              (sermon.mainPoints?.length ?? 0) > 0),
        );
        return {
          ...service.toJSON(),
          lineup: lineup ? { status: lineup.status, songCount: lineup.entries.length } : null,
          sermon: sermon ? { status: sermon.status, mode: sermon.mode, hasContent: hasSermonContent } : null,
        };
      }),
    });
  });

  router.post('/', canCreateService, async (req, res) => {
    const input = CreateServiceSchema.parse(req.body);
    const churchId = req.membership!.churchId;
    const source = input.copyLineupFrom ? await Lineup.findOne({ serviceId: input.copyLineupFrom, churchId }) : null;
    if (input.copyLineupFrom && !source) throw notFound('The service to copy from has no lineup');

    const service = await Service.create({ churchId, date: input.date, ...(input.title ? { title: input.title } : {}) });
    if (source) {
      const lineup = await Lineup.create({
        churchId,
        serviceId: service._id,
        leaderId: source.leaderId,
        notes: source.notes,
        entries: source.entries,
      });
      service.order.push({ kind: 'lineup', refId: lineup._id });
      await service.save();
    }
    res.status(201).json({ service: service.toJSON() });
  });

  /** One service with its lineup and the full songs it uses: everything a musician needs offline. */
  router.get('/:serviceId', async (req, res) => {
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    const lineup = await Lineup.findOne({ serviceId: service._id, churchId: service.churchId });
    const songs = lineup ? await Song.find({ _id: { $in: lineup.entries.map((e) => e.songId) }, churchId: service.churchId }) : [];
    const leader = lineup?.leaderId ? await User.findById(lineup.leaderId) : null;
    const sermon = await Sermon.findOne({ serviceId: service._id, churchId: service.churchId });
    const announcement = await Announcement.findOne({ serviceId: service._id, churchId: service.churchId });
    // The console compares this with its synced copy to show a "changed since sync" notice.
    const changedAt = [service, lineup, sermon, announcement, ...songs]
      .map((doc) => (doc?.get('updatedAt') as Date | undefined)?.getTime() ?? 0)
      .reduce((a, b) => Math.max(a, b), 0);
    res.json({
      service: service.toJSON(),
      lineup: lineup ? { ...lineup.toJSON(), leader: leader ? { id: leader.id, name: leader.name } : null } : null,
      songs: songs.map((song) => song.toJSON()),
      sermon: sermon?.toJSON() ?? null,
      announcement: announcement?.toJSON() ?? null,
      changedAt: new Date(changedAt).toISOString(),
    });
  });

  router.patch('/:serviceId', canPlan, async (req, res) => {
    const input = UpdateServiceSchema.parse(req.body);
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    service.set(input);
    await service.save();
    res.json({ service: service.toJSON() });
  });

  router.delete('/:serviceId', requireRole('admin'), async (req, res) => {
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    await Lineup.deleteMany({ serviceId: service._id, churchId: service.churchId });
    await service.deleteOne();
    res.status(204).end();
  });

  // Create or replace the lineup. Saving with status "submitted" submits it; later edits stay submitted.
  router.put('/:serviceId/lineup', canPlan, async (req, res) => {
    const input = LineupSchema.parse(req.body);
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    const churchId = service.churchId;

    const songs = await Song.find({ _id: { $in: input.entries.map((e) => e.songId) }, churchId }).select('sections defaultFlow');
    const songsById = new Map(songs.map((song) => [song.id as string, song]));
    const entries = input.entries.map((entry, index) => {
      const song = songsById.get(entry.songId);
      if (!song) throw badRequest(`Song ${index + 1} in the lineup is not in the song library`);
      const ids = new Set(song.sections.map((s) => s.id));
      const unknown = (entry.flow ?? []).filter((id) => !ids.has(id));
      if (unknown.length > 0) throw badRequest(`Song ${index + 1} has a flow with sections it doesn't have: ${unknown.join(', ')}`);
      return { ...entry, flow: entry.flow?.length ? entry.flow : song.defaultFlow };
    });

    if (input.leaderId && !(await Membership.exists({ churchId, userId: input.leaderId }))) {
      throw badRequest('The leader must be a member of the church');
    }

    let lineup = await Lineup.findOne({ serviceId: service._id, churchId });
    if (!lineup) {
      lineup = new Lineup({ churchId, serviceId: service._id, leaderId: req.membership!.userId });
      service.order.push({ kind: 'lineup', refId: lineup._id });
      await service.save();
    }
    lineup.set({ entries });
    if (input.leaderId !== undefined) lineup.set({ leaderId: input.leaderId ?? undefined });
    if (input.notes !== undefined) lineup.set({ notes: input.notes });
    if (input.status) {
      if (input.status === 'submitted' && entries.length === 0) throw badRequest('Add at least one song before submitting');
      if (input.status === 'submitted' && lineup.status !== 'submitted') lineup.submittedAt = new Date();
      lineup.status = input.status;
    }
    await lineup.save();
    res.json({ lineup: lineup.toJSON() });
  });

  router.put('/:serviceId/announcements', requireRole('operator'), async (req, res) => {
    const { slides } = AnnouncementsSchema.parse(req.body);
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    let announcement = await Announcement.findOne({ serviceId: service._id, churchId: service.churchId });
    if (!announcement) {
      announcement = new Announcement({ churchId: service.churchId, serviceId: service._id });
      service.order.unshift({ kind: 'announcement', refId: announcement._id });
      await service.save();
    }
    announcement.set({ slides });
    await announcement.save();
    res.json({ announcement: announcement.toJSON() });
  });

  // The operator's running order. Every item must belong to this service.
  router.put('/:serviceId/order', requireRole('operator'), async (req, res) => {
    const { order } = OrderSchema.parse(req.body);
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    const owner = { serviceId: service._id, churchId: service.churchId };
    const models = { lineup: Lineup, sermon: Sermon, announcement: Announcement } as const;
    for (const item of order) {
      const Model = models[item.kind] as typeof Lineup;
      if (!(await Model.exists({ _id: item.refId, ...owner }))) throw badRequest(`The ${item.kind} in the order is not part of this service`);
    }
    service.set({ order });
    await service.save();
    res.json({ service: service.toJSON() });
  });

  router.post('/:serviceId/synced', requireRole('operator'), async (req, res) => {
    const service = await findService(req.membership!.churchId, req.params.serviceId);
    // updateOne, so marking a sync doesn't itself count as a change.
    await Service.updateOne({ _id: service._id }, { $set: { syncedAt: new Date() } }, { timestamps: false });
    res.status(204).end();
  });

  return router;
}

async function findService(churchId: mongoose.Types.ObjectId, serviceId: unknown) {
  if (typeof serviceId !== 'string' || !mongoose.isValidObjectId(serviceId)) throw notFound('Service not found');
  const service = await Service.findOne({ _id: serviceId, churchId });
  if (!service) throw notFound('Service not found');
  return service;
}
