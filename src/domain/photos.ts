// Photo rules shared by the app and its tests.

/** Longest side of a stored photo, in pixels. */
export const MAX_PHOTO_SIDE = 1600;

/** The size to shrink to, or null when the photo is already small enough. */
export function shrinkTo(width: number, height: number): { width: number } | { height: number } | null {
  if (!width || !height) return { width: MAX_PHOTO_SIDE }; // size unknown: let the longer side settle it
  if (Math.max(width, height) <= MAX_PHOTO_SIDE) return null;
  return width >= height ? { width: MAX_PHOTO_SIDE } : { height: MAX_PHOTO_SIDE };
}

/** Exact pixel size after shrinking (for canvases); unchanged when already small enough. */
export function scaledSize(width: number, height: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!longest || longest <= MAX_PHOTO_SIDE) return { width, height };
  const k = MAX_PHOTO_SIDE / longest;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

/** Where a photo's file lives in the private bucket: <lab id>/<entry id>.jpg. */
export const photoKey = (accountId: string, eventId: string) => `${accountId}/${eventId}.jpg`;

export const PHOTO_BUCKET = 'culture-photos';

/** Whether a stored file already exists (so a retried upload counts as done). */
export function isAlreadyUploaded(error: unknown): boolean {
  const e = error as { statusCode?: string | number; message?: string } | null;
  return String(e?.statusCode) === '409' || /already exists/i.test(e?.message ?? '');
}
