import { describe, it, expect, vi, beforeEach } from 'vitest';
import mongoose from 'mongoose';
import { ValidationError } from '../../../core/errors/index.js';

// Mock Inquiry model
vi.mock('../inquiry.model.js', () => ({
  Inquiry: {
    create: vi.fn(),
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
});
