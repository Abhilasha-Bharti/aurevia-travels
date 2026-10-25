import mongoose from 'mongoose';
import { Inquiry } from './inquiry.model.js';
import { Destination } from '../destinations/destination.model.js';
import type { CreateInquiryInput } from '@aurevia/validation';
import { ValidationError } from '../../core/errors/index.js';
import { logger } from '../../core/logger/index.js';

export async function createInquiry(data: CreateInquiryInput) {
  let destinationIdObj: mongoose.Types.ObjectId | undefined = undefined;
  let destinationName = data.destinationName;

  if (data.destinationId) {
    if (!mongoose.Types.ObjectId.isValid(data.destinationId)) {
      throw new ValidationError('Validation failed', [
        { field: 'destinationId', message: 'Invalid destination ID format' },
      ]);
    }

    destinationIdObj = new mongoose.Types.ObjectId(data.destinationId);
    if (!destinationName) {
      const dest = await Destination.findById(destinationIdObj).select('name');
      if (dest) {
        destinationName = dest.name;
      }
    }
  }

  const inquiry = await Inquiry.create({
    destination: destinationIdObj,
    destinationName: destinationName || undefined,
    name: data.name,
    email: data.email,
    phone: data.phone || undefined,
    travelersCount: data.travelersCount || 2,
    preferredSeason: data.preferredSeason || undefined,
    estimatedBudget: data.estimatedBudget || undefined,
    notes: data.notes || undefined,
    status: 'new',
  });

  logger.info(
    { inquiryId: inquiry._id, email: inquiry.email, destination: destinationName },
    'New travel inquiry submitted',
  );

  return {
    id: inquiry._id.toString(),
    destinationName: inquiry.destinationName,
    message: 'Your journey inquiry has been received. Our luxury travel curator will reach out within 24 hours.',
    createdAt: inquiry.createdAt,
  };
}
