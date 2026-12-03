import { SECTION_TYPES } from '@setflow/shared';
import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions, subSchemaOptions } from '../lib/schema';

const sectionSummarySchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: SECTION_TYPES, required: true },
  },
  subSchemaOptions,
);

/** A song in the church's library. Lyrics and chords live in `chordPro`; everything else is derived or metadata. */
const songSchema = new Schema(
  {
    churchId: { type: Schema.Types.ObjectId, ref: 'Church', required: true, index: true },
    title: { type: String, required: true, trim: true },
    artist: { type: String, trim: true },
    originalKey: { type: String, required: true },
    bpm: { type: Number, min: 20, max: 300 },
    timeSig: { type: String },
    chordPro: { type: String, required: true },
    /** Parsed from chordPro on every save, so clients can build flows without parsing. */
    sections: { type: [sectionSummarySchema], default: [] },
    defaultFlow: { type: [String], default: [] },
    ccliNumber: { type: String },
    tags: { type: [String], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  baseSchemaOptions,
);

songSchema.index({ churchId: 1, title: 1 });

export type SongFields = InferSchemaType<typeof songSchema>;
export type SongDoc = HydratedDocument<SongFields>;
export const Song = model('Song', songSchema);
