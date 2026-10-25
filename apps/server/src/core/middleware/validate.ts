import type { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../errors/index.js';

type ValidateSource = 'body' | 'query';

/**
 * Validation middleware factory.
 * Validates request body or query against a Zod schema.
 * Replaces req.body / req.query with the parsed (and transformed) data on success.
 *
 * @param schema  - Zod schema to validate against
 * @param source  - 'body' (default) or 'query'
 */
export function validate(schema: ZodSchema, source: ValidateSource = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const raw = source === 'query' ? req.query : req.body;
      const parsed = schema.parse(raw);
      if (source === 'query') {
        req.query = parsed as typeof req.query;
      } else {
        req.body = parsed;
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        next(new ValidationError('Validation failed', details));
      } else {
        next(error);
      }
    }
  };
}
