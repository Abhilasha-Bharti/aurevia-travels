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

export interface IHotelDocument extends Document {
  destinationId: mongoose.Types.ObjectId;
  placeId?: mongoose.Types.ObjectId;
  name: string;
  slug: string;
  description?: string;
  category?: number;
  address?: string;
  location?: { latitude: number; longitude: number };
  amenities: string[];
  media: mongoose.Types.DocumentArray<IMediaSubdocument>;
  status: DestinationStatusValue;
  createdAt: Date;
  updatedAt: Date;
}

const hotelSchema = new Schema<IHotelDocument>(
  {
    destinationId: { type: Schema.Types.ObjectId, ref: 'Destination', required: true },
    placeId: { type: Schema.Types.ObjectId, ref: 'Place' },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, trim: true },
    category: { type: Number, min: 1, max: 5 },
    address: { type: String, trim: true },
    location: {
      latitude: { type: Number },
      longitude: { type: Number },
    },
    amenities: [{ type: String, trim: true }],
    media: { type: [mediaSubdocumentSchema], default: [] },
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

hotelSchema.index({ destinationId: 1, status: 1 });
hotelSchema.index({ placeId: 1, status: 1 });
hotelSchema.index({ name: 'text' }, { weights: { name: 10 } });

export const Hotel = mongoose.model<IHotelDocument>('Hotel', hotelSchema);
