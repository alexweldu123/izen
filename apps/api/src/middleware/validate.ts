import type { Request, RequestHandler } from 'express';
import type { ZodSchema } from 'zod';

type Source = 'body' | 'query' | 'params';

/**
 * Validate one of req.body / req.query / req.params against a Zod schema.
 * Parsed value replaces the original on the request.
 */
export function validate<T>(schema: ZodSchema<T>, source: Source = 'body'): RequestHandler {
  return (req, _res, next) => {
    try {
      const parsed = schema.parse(req[source] as unknown);
      // Mutate the request — type-safe via Request augmentation
      (req as Request & Record<Source, T>)[source] = parsed;
      next();
    } catch (err) {
      next(err);
    }
  };
}
