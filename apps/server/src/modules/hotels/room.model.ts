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

export interface IRoomDocument extends Document {
  hotelId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  occupancy?: { adults: number; children: number };
  bedType?: string;
  amenities: string[];
  media: mongoose.Types.DocumentArray<IMediaSubdocument>;
  status: DestinationStatusValue;
  createdAt: Date;
  updatedAt: Date;
}

const roomSchema = new Schema<IRoomDocument>(
  {
    hotelId: { type: Schema.Types.ObjectId, ref: 'Hotel', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    occupancy: {
      adults: { type: Number },
      children: { type: Number },
    },
    bedType: { type: String, trim: true },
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

roomSchema.index({ hotelId: 1, status: 1 });

export const Room = mongoose.model<IRoomDocument>('Room', roomSchema);
