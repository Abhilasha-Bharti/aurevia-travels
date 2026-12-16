import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { ValidationError, NotFoundError, AppError, ConflictError } from '../../../core/errors/index.js';

// Mock Inquiry model
vi.mock('../inquiry.model.js', () => ({
  Inquiry: {
    create: vi.fn(),
    find: vi.fn(),
    countDocuments: vi.fn(),
    findById: vi.fn(),
    findOneAndUpdate: vi.fn(),
  },
}));

// Mock Destination model
vi.mock('../../destinations/destination.model.js', () => ({
  Destination: {
    findById: vi.fn(),
  },
}));

// Mock logger
vi.mock('../../../core/logger/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { Inquiry } from '../inquiry.model.js';
import { Destination } from '../../destinations/destination.model.js';
import * as inquiryService from '../inquiry.service.js';

describe('Inquiry Lead Service — Unit Tests', () => {
  const validDestId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates an inquiry linked to a destination and caches destination name', async () => {
    (Destination.findById as any).mockReturnValue({
      select: vi.fn().mockResolvedValue({ name: 'Auli Ski Resort' }),
    });

    const mockCreatedInquiry = {
      _id: new mongoose.Types.ObjectId(),
      destinationName: 'Auli Ski Resort',
      name: 'Eleanor Vance',
      email: 'eleanor@example.com',
      createdAt: new Date(),
    };

    (Inquiry.create as any).mockResolvedValue(mockCreatedInquiry);

    const result = await inquiryService.createInquiry({
      destinationId: validDestId,
      name: 'Eleanor Vance',
      email: 'eleanor@example.com',
      travelersCount: 2,
      notes: 'Interested in winter skiing package.',
    });

    expect(result.id).toBeDefined();
    expect(result.destinationName).toBe('Auli Ski Resort');
    expect(result.message).toContain('received');
    expect(Inquiry.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Eleanor Vance',
        email: 'eleanor@example.com',
        destinationName: 'Auli Ski Resort',
      }),
    );
  });

  it('rejects inquiry with invalid destination ID format', async () => {
    await expect(
      inquiryService.createInquiry({
        destinationId: 'not-a-valid-object-id',
        name: 'John Doe',
        email: 'john@example.com',
        travelersCount: 2,
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('returns a paginated list of inquiries with filtering', async () => {
    const mockInquiryDoc = {
      _id: new mongoose.Types.ObjectId(),
      destinationName: 'Gulmarg',
      name: 'Arthur Pendelton',
      email: 'arthur@example.com',
      phone: '+91 99999 88888',
      travelersCount: 4,
      preferredSeason: 'Winter',
      estimatedBudget: '₹200,000 INR',
      notes: 'Gondola ride and ski pass required',
      status: 'new',
      createdAt: new Date('2026-10-15T10:00:00Z'),
      updatedAt: new Date('2026-10-15T10:00:00Z'),
    };

    const mockQuery = {
      sort: vi.fn().mockReturnThis(),
      skip: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([mockInquiryDoc]),
    };

    (Inquiry.find as any).mockReturnValue(mockQuery);
    (Inquiry.countDocuments as any).mockResolvedValue(1);

    const result = await inquiryService.listInquiries({
      page: 1,
      limit: 10,
      search: 'Arthur',
      status: 'new',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe('Arthur Pendelton');
    expect(result.data[0].status).toBe('new');
    expect(result.pagination.total).toBe(1);
    expect(result.pagination.totalPages).toBe(1);
    expect(result.pagination.hasNext).toBe(false);
    expect(result.pagination.hasPrev).toBe(false);
  });

  it('retrieves an inquiry by its ID', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    const mockInquiryDoc = {
      _id: id,
      destinationName: 'Gulmarg',
      name: 'Arthur Pendelton',
      email: 'arthur@example.com',
      travelersCount: 2,
      status: 'new',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    (Inquiry.findById as any).mockResolvedValue(mockInquiryDoc);

    const result = await inquiryService.getInquiryById(id);
    expect(result.id).toBe(id);
    expect(result.name).toBe('Arthur Pendelton');
  });

  it('throws NotFoundError if inquiry is not found', async () => {
    const id = new mongoose.Types.ObjectId().toString();
    (Inquiry.findById as any).mockResolvedValue(null);

    await expect(inquiryService.getInquiryById(id)).rejects.toThrow(NotFoundError);
  });

  it('throws ValidationError when retrieving inquiry with invalid ID format', async () => {
    await expect(inquiryService.getInquiryById('invalid-id')).rejects.toThrow(ValidationError);
  });

  describe('updateInquiryStatus — Lifecycle & Concurrency', () => {
    const actor = {
      id: 'actor-123',
      email: 'sales@aurevia.com',
      role: 'sales_executive',
    };

    it('successfully transitions new -> contacted with note and audit history', async () => {
      const id = new mongoose.Types.ObjectId().toString();
      const mockUpdated = {
        _id: id,
        name: 'Eleanor Vance',
        email: 'eleanor@example.com',
        status: 'contacted',
        travelersCount: 2,
        statusHistory: [
          {
            fromStatus: 'new',
            toStatus: 'contacted',
            changedBy: actor,
            changedAt: new Date('2026-10-29T19:00:00Z'),
            note: 'Phone consultation scheduled',
          },
        ],
        createdAt: new Date('2026-10-29T10:00:00Z'),
        updatedAt: new Date('2026-10-29T19:00:00Z'),
      };

      (Inquiry.findOneAndUpdate as any).mockResolvedValue(mockUpdated);

      const result = await inquiryService.updateInquiryStatus(
        id,
        {
          status: 'contacted',
          expectedStatus: 'new',
          note: 'Phone consultation scheduled',
        },
        actor,
      );

      expect(result.status).toBe('contacted');
      expect(result.statusHistory).toHaveLength(1);
      expect(result.statusHistory[0].fromStatus).toBe('new');
      expect(result.statusHistory[0].toStatus).toBe('contacted');
      expect(result.statusHistory[0].changedBy.email).toBe('sales@aurevia.com');
      expect(result.statusHistory[0].note).toBe('Phone consultation scheduled');

      expect(Inquiry.findOneAndUpdate).toHaveBeenCalledWith(
        {
          _id: expect.any(mongoose.Types.ObjectId),
          status: 'new',
        },
        expect.objectContaining({
          $set: { status: 'contacted' },
          $push: expect.objectContaining({
            statusHistory: expect.objectContaining({
              fromStatus: 'new',
              toStatus: 'contacted',
              changedBy: actor,
              note: 'Phone consultation scheduled',
            }),
          }),
        }),
        { new: true, runValidators: true },
      );
    });

    it('successfully transitions closed -> contacted (reopening)', async () => {
      const id = new mongoose.Types.ObjectId().toString();
      const mockUpdated = {
        _id: id,
        name: 'Eleanor Vance',
        email: 'eleanor@example.com',
        status: 'contacted',
        travelersCount: 2,
        statusHistory: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (Inquiry.findOneAndUpdate as any).mockResolvedValue(mockUpdated);

      const result = await inquiryService.updateInquiryStatus(
        id,
        {
          status: 'contacted',
          expectedStatus: 'closed',
        },
        actor,
      );

      expect(result.status).toBe('contacted');
    });

    it('rejects same-status update with ValidationError', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      await expect(
        inquiryService.updateInquiryStatus(
          id,
          {
            status: 'contacted',
            expectedStatus: 'contacted',
          },
          actor,
        ),
      ).rejects.toThrow(ValidationError);
    });

    it('rejects invalid transition (new -> converted) with AppError INVALID_STATUS_TRANSITION', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      await expect(
        inquiryService.updateInquiryStatus(
          id,
          {
            status: 'converted',
            expectedStatus: 'new',
          },
          actor,
        ),
      ).rejects.toThrow(AppError);
    });

    it('rejects outgoing transition from converted terminal state', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      await expect(
        inquiryService.updateInquiryStatus(
          id,
          {
            status: 'contacted',
            expectedStatus: 'converted',
          },
          actor,
        ),
      ).rejects.toThrow(AppError);
    });

    it('throws ConflictError (409) when concurrent modification causes status mismatch', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      // findOneAndUpdate matches 0 documents due to status filter
      (Inquiry.findOneAndUpdate as any).mockResolvedValue(null);
      // findById reveals document exists with already changed status
      (Inquiry.findById as any).mockReturnValue({
        select: vi.fn().mockResolvedValue({ status: 'contacted' }),
      });

      await expect(
        inquiryService.updateInquiryStatus(
          id,
          {
            status: 'contacted',
            expectedStatus: 'new', // Stale expectedStatus (document was already changed to contacted)
          },
          actor,
        ),
      ).rejects.toThrow(ConflictError);
    });

    it('throws NotFoundError (404) when inquiry does not exist at all', async () => {
      const id = new mongoose.Types.ObjectId().toString();

      (Inquiry.findOneAndUpdate as any).mockResolvedValue(null);
      (Inquiry.findById as any).mockReturnValue({
        select: vi.fn().mockResolvedValue(null),
      });

      await expect(
        inquiryService.updateInquiryStatus(
          id,
          {
            status: 'contacted',
            expectedStatus: 'new',
          },
          actor,
        ),
      ).rejects.toThrow(NotFoundError);
    });

    it('throws ValidationError when ID is not a valid ObjectId', async () => {
      await expect(
        inquiryService.updateInquiryStatus(
          'not-a-valid-id',
          {
            status: 'contacted',
            expectedStatus: 'new',
          },
          actor,
        ),
      ).rejects.toThrow(ValidationError);
    });

    it('accepts a status update note of exactly 500 characters', async () => {
      const id = new mongoose.Types.ObjectId().toString();
      const note500 = 'a'.repeat(500);
      const mockUpdated = {
        _id: id,
        name: 'Eleanor Vance',
        email: 'eleanor@example.com',
        status: 'contacted',
        travelersCount: 2,
        statusHistory: [
          {
            fromStatus: 'new',
            toStatus: 'contacted',
            changedBy: actor,
            changedAt: new Date(),
            note: note500,
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (Inquiry.findOneAndUpdate as any).mockResolvedValue(mockUpdated);

      const result = await inquiryService.updateInquiryStatus(
        id,
        {
          status: 'contacted',
          expectedStatus: 'new',
          note: note500,
        },
        actor,
      );

      expect(result.status).toBe('contacted');
      expect(Inquiry.findOneAndUpdate).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          $push: {
            statusHistory: expect.objectContaining({
              note: note500,
            }),
          },
        }),
        expect.anything(),
      );
    });

    it('rejects a status update note exceeding 500 characters with ValidationError and skips DB write', async () => {
      const id = new mongoose.Types.ObjectId().toString();
      const note501 = 'a'.repeat(501);
      (Inquiry.findOneAndUpdate as any).mockClear();

      await expect(
        inquiryService.updateInquiryStatus(
          id,
          {
            status: 'contacted',
            expectedStatus: 'new',
            note: note501,
          },
          actor,
        ),
      ).rejects.toThrow(ValidationError);

      // Verify DB write was never invoked
      expect(Inquiry.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it('treats whitespace-only note as undefined and successfully updates', async () => {
      const id = new mongoose.Types.ObjectId().toString();
      const mockUpdated = {
        _id: id,
        name: 'Eleanor Vance',
        email: 'eleanor@example.com',
        status: 'contacted',
        travelersCount: 2,
        statusHistory: [
          {
            fromStatus: 'new',
            toStatus: 'contacted',
            changedBy: actor,
            changedAt: new Date(),
            note: undefined,
          },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (Inquiry.findOneAndUpdate as any).mockResolvedValue(mockUpdated);

      const result = await inquiryService.updateInquiryStatus(
        id,
        {
          status: 'contacted',
          expectedStatus: 'new',
          note: '     ',
        },
        actor,
      );

      expect(result.status).toBe('contacted');
      expect(Inquiry.findOneAndUpdate).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          $push: {
            statusHistory: expect.objectContaining({
              note: undefined,
            }),
          },
        }),
        expect.anything(),
      );
    });
  });
});
