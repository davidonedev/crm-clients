const NOT_A_PROFILE = new Set(['p', 'reel', 'reels', 'explore', 'stories', 'tv']);

/** Handle em minúsculas, sem @ nem URL, ou null. */
export function normalizeInstagram(raw: string): string | null {
  let value = raw.trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//, '');
  value = value.split(/[/?#]/)[0] ?? '';
  value = value.replace(/^@/, '');
  if (NOT_A_PROFILE.has(value)) return null;
  return /^[a-z0-9._]{1,30}$/.test(value) ? value : null;
}
