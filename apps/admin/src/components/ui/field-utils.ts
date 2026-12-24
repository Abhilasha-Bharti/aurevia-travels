export const CONTROL_BASE_CLASSES =
  'block w-full rounded-lg border bg-white text-sm text-slate-900 placeholder:text-slate-500 transition-colors duration-fast focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400';

export const CONTROL_NORMAL_STATE =
  'border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/20';

export const CONTROL_ERROR_STATE =
  'border-rose-500 focus:border-rose-600 focus:ring-2 focus:ring-rose-200';

/**
 * Computes `aria-describedby` cleanly from caller-supplied IDs plus helper/error IDs.
 */
export function buildDescribedBy(
  id: string,
  opts: { ariaDescribedBy?: string; hasError?: boolean; hasHelper?: boolean },
): string | undefined {
  const ids = [
    opts.ariaDescribedBy,
    opts.hasError ? `${id}-error` : opts.hasHelper ? `${id}-helper` : undefined,
  ].filter(Boolean);

  return ids.length > 0 ? ids.join(' ') : undefined;
}
