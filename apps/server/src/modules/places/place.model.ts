import mongoose, { Schema, type Document } from 'mongoose';
import type { DestinationStatusValue } from '@aurevia/shared-types';

export interface IMediaSubdocument {
  _id: mongoose.Types.ObjectId;
  url: string;
  providerId?: string;
  type: string;
  alt: string;
  order: number;
  isPrimary: boolean;
}

const mediaSubdocumentSchema = new Schema(
  {
    url: { type: String, required: true },
    providerId: { type: String, trim: true },
    type: { type: String, enum: ['image'], default: 'image' },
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

export interface IPlaceDocument extends Document {
  destinationId: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  type: string;
  media: mongoose.Types.DocumentArray<IMediaSubdocument>;
  location?: { latitude: number; longitude: number };
  status: DestinationStatusValue;
  createdAt: Date;
  updatedAt: Date;
}

const placeSchema = new Schema<IPlaceDocument>(
  {
    destinationId: { type: Schema.Types.ObjectId, ref: 'Destination', required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, trim: true },
    type: { type: String, required: true, trim: true },
    media: { type: [mediaSubdocumentSchema], default: [] },
    location: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
    },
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

placeSchema.index({ destinationId: 1, status: 1 });
placeSchema.index({ name: 'text', description: 'text' }, { weights: { name: 10, description: 1 } });

export const Place = mongoose.model<IPlaceDocument>('Place', placeSchema);
