/**
 * Resolves stored media URLs safely across local Vite proxy (/uploads/...) and
 * separated production deployments where VITE_API_BASE_URL points to the API host.
 */
export function resolveMediaUrl(
  url?: string | null,
  apiBaseUrl: string | undefined = import.meta.env.VITE_API_BASE_URL,
): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|data:|blob:|\/\/)/i.test(trimmed)) {
    return trimmed;
  }

  if (trimmed.startsWith('/uploads')) {
    const rawBase = apiBaseUrl?.trim();
    if (rawBase && /^https?:\/\//i.test(rawBase)) {
      try {
        return `${new URL(rawBase).origin}${trimmed}`;
      } catch {
        return trimmed;
      }
    }
  }

  return trimmed;
}
