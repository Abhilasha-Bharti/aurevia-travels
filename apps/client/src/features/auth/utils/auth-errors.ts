import type { AxiosError } from 'axios';

export type AuthFailureKind = 'unauthenticated' | 'recoverable';

/**
 * Sentinel error thrown for malformed, unauthorized, or role/portal-mismatched
 * authentication payloads so recovery logic always fails closed.
 */
export class AuthRejectionError extends Error {
  constructor(message = 'Authentication verification rejected') {
    super(message);
    this.name = 'AuthRejectionError';
  }
}

interface ApiErrorBody {
  message?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

const RECOVERABLE_NETWORK_CODES = new Set([
  'ECONNABORTED',
  'ETIMEDOUT',
  'ERR_NETWORK',
  'ECONNRESET',
  'ENOTFOUND',
  'ECONNREFUSED',
]);

/**
 * Extracts numeric HTTP response status from Axios-shaped error objects when available.
 */
export function extractAuthErrorStatus(error: unknown): number | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: unknown }).response;
    if (typeof response === 'object' && response !== null && 'status' in response) {
      const status = (response as { status?: unknown }).status;
      if (typeof status === 'number' && Number.isFinite(status)) {
        return status;
      }
    }
  }
  return undefined;
}

/**
 * Pure, fail-closed failure classifier for session initialization and recovery:
 * - Hard rejections (401, 403, 404, malformed/unauthorized payloads, non-recoverable 4xx) -> `unauthenticated`
 * - Transient infrastructure/throttle errors (429, 500-599, network/timeout without HTTP response) -> `recoverable`
 */
export function classifyAuthError(error: unknown): AuthFailureKind {
  if (error instanceof AuthRejectionError) {
    return 'unauthenticated';
  }

  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: unknown }).response;
    if (response !== undefined) {
      const status = extractAuthErrorStatus(error);
      if (status === undefined) {
        return 'unauthenticated';
      }
      if (status === 429 || (status >= 500 && status <= 599)) {
        return 'recoverable';
      }
      return 'unauthenticated';
    }
  }

  if (typeof error === 'object' && error !== null) {
    const errObj = error as { code?: unknown; isAxiosError?: unknown; request?: unknown };
    if (typeof errObj.code === 'string' && RECOVERABLE_NETWORK_CODES.has(errObj.code)) {
      return 'recoverable';
    }
    if (errObj.isAxiosError === true || 'request' in errObj) {
      return 'recoverable';
    }
  }

  if (
    error instanceof Error &&
    !(error instanceof TypeError) &&
    !(error instanceof SyntaxError) &&
    !(error instanceof RangeError) &&
    !(error instanceof ReferenceError) &&
    /network error|timeout|failed to fetch|econn|offline|aborted/i.test(error.message)
  ) {
    return 'recoverable';
  }

  return 'unauthenticated';
}

/**
 * Extracts a safe, customer-friendly error message from API/network errors without
 * leaking stack traces, tokens, or internal diagnostics.
 */
export function extractAuthErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const axiosErr = error as AxiosError<ApiErrorBody>;
    const status = axiosErr.response?.status;
    const body = axiosErr.response?.data;
    const apiMessage = body?.error?.message || body?.message;

    if (typeof apiMessage === 'string' && apiMessage.trim().length > 0) {
      return apiMessage.trim();
    }

    if (status === 429) {
      return 'Too many attempts. Please wait a moment before trying again.';
    }
  }

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const rawMsg = (error as { message?: unknown }).message;
    if (typeof rawMsg === 'string' && /network error/i.test(rawMsg)) {
      return 'Unable to connect right now. Please check your internet connection and try again.';
    }
  }

  return fallback;
}
