import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions, subSchemaOptions } from '../lib/schema';

/**
 * Service, Lineup, Sermon and Announcement: the Sunday and everything that hangs off it.
 * Phase 1 defines the models; their routes arrive with the apps that use them (phases 2–4).
 */

const orderItemSchema = new Schema(
  {
    kind: { type: String, enum: ['lineup', 'sermon', 'announcement'], required: true },
    refId: { type: Schema.Types.ObjectId, required: true },
  },
  subSchemaOptions,
);

const serviceSchema = new Schema(
  {
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    date: { type: Date, required: true },
    title: { type: String, trim: true, default: 'Sunday Service' },
    status: { type: String, enum: ['planning', 'ready', 'live', 'archived'], default: 'planning' },
    /** Running order of the service. */
    order: { type: [orderItemSchema], default: [] },
    /** When the projector console last downloaded this service. Shown to the pastor. */
    syncedAt: { type: Date },
  },
  baseSchemaOptions,
);
serviceSchema.index({ churchId: 1, date: 1 });

const lineupEntrySchema = new Schema(
  {
    songId: { type: Schema.Types.ObjectId, ref: 'Song', required: true },
    key: { type: String, required: true },
    /** Section ids in the order they're sung, e.g. ["v1", "c1", "v2", "c1", "b1", "c1"]. */
    flow: { type: [String], default: [] },
    notes: { type: String },
  },
  subSchemaOptions,
);

const lineupSchema = new Schema(
  {
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    leaderId: { type: Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['draft', 'submitted'], default: 'draft' },
    submittedAt: { type: Date },
    /** Notes for the whole team, e.g. "Start with a short prayer". */
    notes: { type: String },
    entries: { type: [lineupEntrySchema], default: [] },
  },
  baseSchemaOptions,
);

lineupSchema.index({ serviceId: 1 }, { unique: true });

const verseRefSchema = new Schema(
  {
    /** As typed, e.g. "Juan 3:16" or "Roma 8:28-30". */
    ref: { type: String, required: true },
    /** Translation codes to show side by side, e.g. ["ceb-ocb", "kjv"]. */
    translations: { type: [String], default: [] },
  },
  subSchemaOptions,
);

const deckSlideSchema = new Schema(
  {
    id: { type: String, required: true },
    layout: { type: String, enum: ['title', 'content', 'two-column', 'scripture', 'quote', 'image'], required: true },
    title: { type: String },
    subtitle: { type: String },
    body: { type: String },
    bullets: { type: [String], default: undefined },
    secondaryTitle: { type: String },
    secondaryBody: { type: String },
    verseRef: { type: String },
    translations: { type: [String], default: undefined },
    imageUrl: { type: String },
    background: { type: String },
    textColor: { type: String },
    align: { type: String, enum: ['left', 'center'] },
    notes: { type: String },
  },
  subSchemaOptions,
);

const sermonSchema = new Schema(
  {
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    pastorId: { type: Schema.Types.ObjectId, ref: 'User' },
    title: { type: String, trim: true },
    speaker: { type: String, trim: true },
    mode: { type: String, enum: ['deck', 'slides', 'verses'], required: true },
    /** Mode "deck": editable multi-slide sermon presentation built in the pastor portal. */
    deckSlides: { type: [deckSlideSchema], default: [] },
    /** Mode "slides": the uploaded file, kept for download, and the converted slide images. */
    originalFileUrl: { type: String },
    slideImages: { type: [String], default: [] },
    /** Mode "verses". */
    verses: { type: [verseRefSchema], default: [] },
    mainPoints: { type: [String], default: [] },
    status: { type: String, enum: ['draft', 'submitted'], default: 'draft' },
  },
  baseSchemaOptions,
);

const announcementSlideSchema = new Schema(
  {
    title: { type: String, trim: true },
    body: { type: String, trim: true },
  },
  subSchemaOptions,
);

const announcementSchema = new Schema(
  {
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    slides: { type: [announcementSlideSchema], default: [] },
  },
  baseSchemaOptions,
);

export type ServiceFields = InferSchemaType<typeof serviceSchema>;
export type ServiceDoc = HydratedDocument<ServiceFields>;
export const Service = model('Service', serviceSchema);

export type LineupFields = InferSchemaType<typeof lineupSchema>;
export const Lineup = model('Lineup', lineupSchema);

export type SermonFields = InferSchemaType<typeof sermonSchema>;
export const Sermon = model('Sermon', sermonSchema);

export type AnnouncementFields = InferSchemaType<typeof announcementSchema>;
export const Announcement = model('Announcement', announcementSchema);
