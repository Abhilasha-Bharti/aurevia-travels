export interface LookupErrorClassification {
  title: string;
  message: string;
  canRetry: boolean;
}

/**
 * Classifies detail/edit lookup failures into user-safe messages and retry guidance
 * without exposing raw server internals.
 */
export function describeLookupError(
  entityLabel: string,
  status: number | null,
  rawMessage: string | null | undefined,
): LookupErrorClassification {
  const normalized = (rawMessage || '').trim();
  const titleEntity = entityLabel.charAt(0).toUpperCase() + entityLabel.slice(1);

  if (status === 401 || status === 403 || /unauthorized|forbidden|permission/i.test(normalized)) {
    return {
      title: `Access denied`,
      message:
        normalized ||
        `Your account does not have permission to access this ${entityLabel} record.`,
      canRetry: false,
    };
  }

  if (status === 404 || /not found/i.test(normalized)) {
    return {
      title: `${titleEntity} not found`,
      message:
        normalized ||
        `The requested ${entityLabel} record could not be found or is no longer available.`,
      canRetry: true,
    };
  }

  if (status === 400 || /invalid.*id|cast/i.test(normalized)) {
    return {
      title: `Invalid ${entityLabel} identifier`,
      message: normalized || `The ${entityLabel} identifier in the URL is not valid.`,
      canRetry: false,
    };
  }

  return {
    title: `Unable to load ${entityLabel}`,
    message:
      normalized ||
      `Could not load ${entityLabel} details due to a server or network error. Please retry.`,
    canRetry: true,
  };
}
