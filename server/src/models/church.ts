import { Schema, model, type InferSchemaType, type HydratedDocument } from 'mongoose';
import { baseSchemaOptions, subSchemaOptions } from '../lib/schema';

const slideThemeSchema = new Schema(
  {
    backgroundType: { type: String, enum: ['color', 'image'], default: 'color' },
    /** A colour like "#000000", or an image URL when backgroundType is "image". */
    background: { type: String, default: '#000000' },
    textColor: { type: String, default: '#ffffff' },
    fontFamily: { type: String, default: 'Inter' },
    fontSize: { type: Number, default: 48, min: 16, max: 160 },
    /** Show the small corner logo on lyric and verse slides. */
    showCornerLogo: { type: Boolean, default: false },
  },
  subSchemaOptions,
);

const churchSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    timezone: { type: String, default: 'Asia/Manila' },
    /** Branding: shown on login and loading screens, the console splash and the PWA icon. */
    logoSquareUrl: { type: String },
    logoWideUrl: { type: String },
    brandColor: { type: String, default: '#2563eb' },
    slideTheme: { type: slideThemeSchema, default: () => ({}) },
    ccliLicenseNumber: { type: String },
  },
  baseSchemaOptions,
);

export type ChurchFields = InferSchemaType<typeof churchSchema>;
export type ChurchDoc = HydratedDocument<ChurchFields>;
export const Church = model('Church', churchSchema);
