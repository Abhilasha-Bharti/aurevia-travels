import { describe, it, expect, vi } from 'vitest';
import type { Request, Response } from 'express';
import { createOriginValidator } from '../validateOrigin.js';
import { ForbiddenError } from '../../errors/index.js';

describe('validateOrigin Middleware', () => {
  const allowedOrigins = ['http://localhost:5173', 'https://admin.aurevia.com', 'https://aurevia.com'];
  const validator = createOriginValidator(allowedOrigins);

  const mockResponse = {} as Response;

  function createMockReq(headers: Record<string, string | undefined>): Request {
    return {
      headers: { ...headers },
    } as unknown as Request;
  }

  it('rejects request when X-Requested-With header is missing', () => {
    const req = createMockReq({
      origin: 'http://localhost:5173',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
    expect(err.message).toMatch(/Missing required X-Requested-With header/);
  });

  it('rejects request when X-Requested-With header is invalid', () => {
    const req = createMockReq({
      'x-requested-with': 'Fetch',
      origin: 'http://localhost:5173',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/XMLHttpRequest is required/);
  });

  it('rejects request when Origin header is missing', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/Missing required Origin header/);
  });

  it('rejects request when Origin header is "null"', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      origin: 'null',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/null or empty origin is rejected/);
  });

  it('rejects request when Origin is malformed', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      origin: 'not-a-valid-origin-url',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/Malformed Origin header/);
  });

  it('rejects request with path or trailing slash in Origin', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      origin: 'http://localhost:5173/',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/Malformed Origin header/);
  });

  it('rejects untrusted origin', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      origin: 'https://evil-attacker.com',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/Untrusted Origin/);
  });

  it('rejects attacker domain mimicking trusted origins (e.g. https://localhost.evil.com or invalid hostname)', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      origin: 'https://localhost.evil.com',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/Untrusted Origin/);
  });

  it('does NOT fall back to Referer when Origin is missing', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      referer: 'http://localhost:5173/dashboard',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
    expect(err.message).toMatch(/Missing required Origin header/);
  });

  it('accepts trusted Origin and valid X-Requested-With header', () => {
    const req = createMockReq({
      'x-requested-with': 'XMLHttpRequest',
      origin: 'http://localhost:5173',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith(); // called with no error argument
  });

  it('accepts case-insensitive X-Requested-With: xmlhttprequest', () => {
    const req = createMockReq({
      'x-requested-with': 'xmlhttprequest',
      origin: 'https://aurevia.com',
    });
    const next = vi.fn();

    validator(req, mockResponse, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
  });
});
