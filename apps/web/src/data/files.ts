import { engine } from '../sync';
import { UserError } from './actions';

const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'] as const;
const urlCache = new Map<string, { url: string; expiresAt: number }>();
const pendingUrls = new Map<string, Promise<string>>();

async function authHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const session = await engine.getSession();
  if (!session) throw new UserError('Sign in again before using pictures.');
  return { authorization: `Bearer ${session.token}`, ...extra };
}

async function sign(body: Record<string, string>): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch('/api/files/sign', {
      method: 'POST',
      headers: await authHeaders({ 'content-type': 'application/json' }),
      body: JSON.stringify(body),
    });
  } catch {
    throw new UserError('Could not reach file storage. Check your connection and try again.');
  }
  const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new UserError(typeof payload.error === 'string' ? payload.error : 'File storage did not answer.');
  }
  return payload;
}

/** Upload a photo straight to storage and return the key to save on the item. */
export async function uploadPhoto(file: File): Promise<string> {
  const type = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
  if (!(ALLOWED_PHOTO_TYPES as readonly string[]).includes(type)) {
    throw new UserError('Pictures must be JPEG, PNG, WebP or HEIC.');
  }
  const fileName = file.name || `photo.${type.split('/')[1] === 'jpeg' ? 'jpg' : type.split('/')[1]}`;
  let uploaded: Response;
  try {
    // Through the API, not straight to storage: a browser PUT to R2 dies on its CORS
    // preflight (403) unless the bucket has a CORS policy.
    uploaded = await fetch(`/api/files/upload?fileName=${encodeURIComponent(fileName)}`, {
      method: 'PUT',
      headers: await authHeaders({ 'content-type': type }),
      body: file,
    });
  } catch {
    throw new UserError('The picture did not upload. Check your connection and try again.');
  }
  const payload = (await uploaded.json().catch(() => ({}))) as Record<string, unknown>;
  if (!uploaded.ok) {
    throw new UserError(typeof payload.error === 'string' ? payload.error : 'The picture did not upload. Please try again.');
  }
  return String(payload.key);
}

/** A short-lived URL for showing or embedding a stored file. */
export async function fileUrl(key: string): Promise<string> {
  const cached = urlCache.get(key);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url;
  const inFlight = pendingUrls.get(key);
  if (inFlight) return inFlight;

  const request = sign({ action: 'get', key }).then((payload) => {
    const url = String(payload.url);
    const expiresIn = typeof payload.expiresIn === 'number' ? payload.expiresIn : 900;
    urlCache.set(key, { url, expiresAt: Date.now() + expiresIn * 1000 });
    return url;
  });
  pendingUrls.set(key, request);
  try {
    return await request;
  } finally {
    pendingUrls.delete(key);
  }
}

export interface SheetPhoto {
  bytes: Uint8Array;
  width: number;
  height: number;
}

/** Fetch a photo and turn it into a JPEG the PDF can embed, whatever the upload format was. */
export async function sheetPhoto(key: string): Promise<SheetPhoto | null> {
  try {
    // Through the API: reading a presigned URL with fetch needs bucket CORS too.
    const response = await fetch(`/api/files/download?key=${encodeURIComponent(key)}`, {
      headers: await authHeaders(),
    });
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob());
    const scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (!blob) return null;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width, height };
  } catch {
    return null;
  }
}
