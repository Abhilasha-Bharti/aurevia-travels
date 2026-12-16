import mongoose, { Schema, type Document } from 'mongoose';

export interface IStatusHistoryEntryDocument {
  fromStatus: 'new' | 'contacted' | 'qualified' | 'converted' | 'closed';
  toStatus: 'new' | 'contacted' | 'qualified' | 'converted' | 'closed';
  changedBy: {
    id: string;
    email: string;
    role: string;
  };
  changedAt: Date;
  note?: string;
}

export interface IInquiryDocument extends Document {
  destination?: mongoose.Types.ObjectId;
  destinationName?: string;
  name: string;
  email: string;
  phone?: string;
  travelersCount: number;
  preferredSeason?: string;
  estimatedBudget?: string;
  notes?: string;
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'closed';
  statusHistory?: IStatusHistoryEntryDocument[];
  createdAt: Date;
  updatedAt: Date;
}

const statusHistoryEntrySchema = new Schema(
  {
    fromStatus: {
      type: String,
      enum: ['new', 'contacted', 'qualified', 'converted', 'closed'],
      required: true,
    },
    toStatus: {
      type: String,
      enum: ['new', 'contacted', 'qualified', 'converted', 'closed'],
      required: true,
    },
    changedBy: {
      id: { type: String, required: true },
      email: { type: String, required: true },
      role: { type: String, required: true },
    },
    changedAt: { type: Date, required: true, default: Date.now },
    note: { type: String, trim: true, maxlength: 500 },
  },
  { _id: true },
);

const inquirySchema = new Schema<IInquiryDocument>(
  {
    destination: { type: Schema.Types.ObjectId, ref: 'Destination' },
    destinationName: { type: String, trim: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    travelersCount: { type: Number, required: true, default: 2, min: 1, max: 50 },
    preferredSeason: { type: String, trim: true },
    estimatedBudget: { type: String, trim: true },
    notes: { type: String, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['new', 'contacted', 'qualified', 'converted', 'closed'],
      default: 'new',
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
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

inquirySchema.index({ destination: 1, status: 1 });
inquirySchema.index({ email: 1, createdAt: -1 });

export const Inquiry = mongoose.model<IInquiryDocument>('Inquiry', inquirySchema);
