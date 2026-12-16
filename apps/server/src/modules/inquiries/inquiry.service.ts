import mongoose, { FilterQuery, SortOrder } from 'mongoose';
import { Inquiry, type IInquiryDocument } from './inquiry.model.js';
import { Destination } from '../destinations/destination.model.js';
import { INQUIRY_STATUS_TRANSITIONS } from '@aurevia/shared-types';
import type { CreateInquiryInput, InquiryQueryInput, UpdateInquiryStatusInput } from '@aurevia/validation';
import { ValidationError, NotFoundError, AppError, ConflictError } from '../../core/errors/index.js';
import { logger } from '../../core/logger/index.js';

export function formatInquiryResponse(inquiry: IInquiryDocument) {
  return {
    id: inquiry._id.toString(),
    destination: inquiry.destination ? inquiry.destination.toString() : undefined,
    destinationName: inquiry.destinationName,
    name: inquiry.name,
    email: inquiry.email,
    phone: inquiry.phone,
    travelersCount: inquiry.travelersCount,
    preferredSeason: inquiry.preferredSeason,
    estimatedBudget: inquiry.estimatedBudget,
    notes: inquiry.notes,
    status: inquiry.status,
    statusHistory:
      inquiry.statusHistory?.map((entry) => ({
        fromStatus: entry.fromStatus,
        toStatus: entry.toStatus,
        changedBy: {
          id: entry.changedBy.id,
          email: entry.changedBy.email,
          role: entry.changedBy.role,
        },
        changedAt:
          entry.changedAt instanceof Date
            ? entry.changedAt.toISOString()
            : new Date(entry.changedAt).toISOString(),
        note: entry.note,
      })) || [],
    createdAt: inquiry.createdAt.toISOString(),
    updatedAt: inquiry.updatedAt.toISOString(),
  };
}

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

export async function listInquiries(query: InquiryQueryInput) {
  const {
    page = 1,
    limit = 20,
    search,
    status,
    destinationId,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const filter: FilterQuery<IInquiryDocument> = {};

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { email: { $regex: escaped, $options: 'i' } },
      { destinationName: { $regex: escaped, $options: 'i' } },
      { notes: { $regex: escaped, $options: 'i' } },
    ];
  }

  if (status) {
    filter.status = status;
  }

  if (destinationId) {
    if (mongoose.Types.ObjectId.isValid(destinationId)) {
      filter.destination = new mongoose.Types.ObjectId(destinationId);
    }
  }

  const skip = (page - 1) * limit;
  const sort = { [sortBy]: sortOrder === 'asc' ? 1 : -1 } as Record<string, SortOrder>;

  const [inquiries, total] = await Promise.all([
    Inquiry.find(filter).sort(sort).skip(skip).limit(limit).exec(),
    Inquiry.countDocuments(filter),
  ]);

  return {
    data: inquiries.map(formatInquiryResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      hasNext: page * limit < total,
      hasPrev: page > 1,
    },
  };
}

export async function getInquiryById(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ValidationError('Validation failed', [
      { field: 'id', message: 'Invalid inquiry ID format' },
    ]);
  }

  const inquiry = await Inquiry.findById(id);
  if (!inquiry) {
    throw new NotFoundError('Inquiry');
  }

  return formatInquiryResponse(inquiry);
}

export async function updateInquiryStatus(
  id: string,
  input: UpdateInquiryStatusInput,
  actor: { id: string; email: string; role: string },
) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ValidationError('Validation failed', [
      { field: 'id', message: 'Invalid inquiry ID format' },
    ]);
  }

  const { status: targetStatus, expectedStatus, note } = input;

  // 1. Note length validation (defense-in-depth for service invocations)
  const trimmedNote = note !== undefined && note !== null ? note.trim() : undefined;
  if (trimmedNote && trimmedNote.length > 500) {
    throw new ValidationError('Validation failed', [
      { field: 'note', message: 'Status update note must not exceed 500 characters' },
    ]);
  }

  // 2. Same-status rejection
  if (targetStatus === expectedStatus) {
    throw new ValidationError('Validation failed', [
      { field: 'status', message: 'Target status must be different from current status' },
    ]);
  }

  // 3. Strict transition matrix validation
  const allowedNext = INQUIRY_STATUS_TRANSITIONS[expectedStatus] || [];
  if (!allowedNext.includes(targetStatus)) {
    throw new AppError(
      `Cannot transition inquiry from '${expectedStatus}' to '${targetStatus}'. Allowed next statuses: ${allowedNext.join(', ') || 'none (terminal state)'}.`,
      400,
      'INVALID_STATUS_TRANSITION',
    );
  }

  const objectId = new mongoose.Types.ObjectId(id);

  // 4. Concurrency-safe atomic single-document update
  const updated = await Inquiry.findOneAndUpdate(
    {
      _id: objectId,
      status: expectedStatus, // Optimistic concurrency filter
    },
    {
      $set: { status: targetStatus },
      $push: {
        statusHistory: {
          fromStatus: expectedStatus,
          toStatus: targetStatus,
          changedBy: {
            id: actor.id,
            email: actor.email,
            role: actor.role,
          },
          changedAt: new Date(),
          note: trimmedNote || undefined,
        },
      },
    },
    { new: true, runValidators: true },
  );

  // 5. Distinguish 404 from 409 conflict
  if (!updated) {
    const existing = await Inquiry.findById(objectId).select('status');
    if (!existing) {
      throw new NotFoundError('Inquiry');
    }
    throw new ConflictError(
      `Inquiry status was modified concurrently by another user (current status in database: '${existing.status}'). Please refresh before updating.`,
    );
  }

  logger.info(
    {
      inquiryId: updated._id,
      fromStatus: expectedStatus,
      toStatus: targetStatus,
      actorId: actor.id,
      actorRole: actor.role,
    },
    'Inquiry lifecycle status updated',
  );

  return formatInquiryResponse(updated);
}
