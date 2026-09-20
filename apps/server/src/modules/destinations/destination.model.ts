import mongoose, { Schema, type Document } from 'mongoose';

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

countrySchema.index({ slug: 1 }, { unique: true });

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

regionSchema.index({ slug: 1 }, { unique: true });
regionSchema.index({ country: 1 });

export const Region = mongoose.model<IRegionDocument>('Region', regionSchema);

// ─── Destination ───────────────────────────────────────────

export interface IDestinationDocument extends Document {
  name: string;
  slug: string;
  region: mongoose.Types.ObjectId;
  description?: string;
  shortDescription?: string;
  coordinates?: { latitude: number; longitude: number };
  images: string[];
  coverImage?: string;
  isActive: boolean;
  isFeatured: boolean;
  bestTimeToVisit: string[];
  altitude?: number;
  tags: string[];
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
    images: [{ type: String }],
    coverImage: { type: String },
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    bestTimeToVisit: [{ type: String }],
    altitude: { type: Number },
    tags: [{ type: String }],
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

destinationSchema.index({ slug: 1 }, { unique: true });
destinationSchema.index({ region: 1 });
destinationSchema.index({ isFeatured: 1, isActive: 1 });

export const Destination = mongoose.model<IDestinationDocument>(
  'Destination',
  destinationSchema,
);
