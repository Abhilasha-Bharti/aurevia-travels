import mongoose, { Schema, type Document } from 'mongoose';
import type { DestinationStatusValue } from '@aurevia/shared-types';

// ─── Country ───────────────────────────────────────────────

export interface ICountryDocument extends Document {
  name: string;
  code: string;
  slug: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const countrySchema = new Schema<ICountryDocument>(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, uppercase: true, unique: true, maxlength: 3 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = (ret._id as { toString(): string }).toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Note: unique: true on field definition already creates an index.
// Explicit index below is for any additional options or future reference.
countrySchema.index({ isActive: 1 });

export const Country = mongoose.model<ICountryDocument>('Country', countrySchema);

// ─── Region ────────────────────────────────────────────────

export interface IRegionDocument extends Document {
  name: string;
  slug: string;
  country: mongoose.Types.ObjectId;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const regionSchema = new Schema<IRegionDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    country: { type: Schema.Types.ObjectId, ref: 'Country', required: true },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = (ret._id as { toString(): string }).toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

regionSchema.index({ country: 1, isActive: 1 });

export const Region = mongoose.model<IRegionDocument>('Region', regionSchema);

// ─── Destination ───────────────────────────────────────────
//
// Lifecycle:
//   draft     → Created by admin, not visible to customers.
//   published → Visible to customers (isActive implicit in status).
//   archived  → Soft-deleted. Preserves referential integrity for
//               hotels, packages, bookings in future sprints.
//
// Public APIs filter: status = 'published'
// Admin APIs see all statuses.

// ── Media Subdocument ──────────────────────────────────────

export interface IMediaSubdocument {
  _id: mongoose.Types.ObjectId;
  url: string;
  providerId?: string;
  thumbnailUrl?: string;
  type: 'image' | 'video';
  alt: string;
  order: number;
  isPrimary: boolean;
}

const mediaSubdocumentSchema = new Schema(
  {
    url: { type: String, required: true },
    providerId: { type: String, trim: true },
    thumbnailUrl: { type: String, trim: true },
    type: { type: String, enum: ['image', 'video'], default: 'image' },
    alt: { type: String, default: '', trim: true, maxlength: 300 },
    order: { type: Number, default: 0 },
    isPrimary: { type: Boolean, default: false },
  },
  {
    _id: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = (ret._id as { toString(): string }).toString();
        delete ret._id;
        return ret;
      },
    },
  },
);

// ── Destination Document ───────────────────────────────────

export interface IDestinationDocument extends Document {
  name: string;
  slug: string;
  region: mongoose.Types.ObjectId;
  description?: string;
  shortDescription?: string;
  coordinates?: { latitude: number; longitude: number };
  coverImage?: string;
  images: string[];
  media: mongoose.Types.DocumentArray<IMediaSubdocument>;
  status: DestinationStatusValue;
  isFeatured: boolean;
  sortOrder: number;
  bestTimeToVisit: string[];
  altitude?: number;
  tags: string[];
  seoTitle?: string;
  seoDescription?: string;
  createdAt: Date;
  updatedAt: Date;
}

const destinationSchema = new Schema<IDestinationDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    region: { type: Schema.Types.ObjectId, ref: 'Region', required: true },
    description: { type: String, trim: true },
    shortDescription: { type: String, trim: true, maxlength: 300 },
    coordinates: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
    coverImage: { type: String },
    images: [{ type: String }],
    media: { type: [mediaSubdocumentSchema], default: [] },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
    },
    isFeatured: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    bestTimeToVisit: [{ type: String }],
    altitude: { type: Number },
    tags: [{ type: String }],
    seoTitle: { type: String, trim: true, maxlength: 70 },
    seoDescription: { type: String, trim: true, maxlength: 160 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = (ret._id as { toString(): string }).toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// ── Indexes ────────────────────────────────────────────────
// slug has unique: true — index is created automatically.
// Listing query performance: status + featured + sort order
destinationSchema.index({ status: 1, isFeatured: 1, sortOrder: 1 });
// Region-scoped listing
destinationSchema.index({ region: 1, status: 1 });
// Text search across name, description, and tags
destinationSchema.index(
  { name: 'text', description: 'text', tags: 'text' },
  { weights: { name: 10, tags: 5, description: 1 } },
);

export const Destination = mongoose.model<IDestinationDocument>(
  'Destination',
  destinationSchema,
);

