import { randomUUID } from 'node:crypto';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Env } from './env';

const DOWNLOAD_TTL_SECONDS = 15 * 60;

/** Photos are a few MB straight off a phone; cap proxied uploads well above that. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Contracts, receipts and photos only. */
export const ALLOWED_CONTENT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
] as const;

export interface FileStorage {
  /** Stores the bytes server-side and returns the key to save on the item. */
  upload(fileName: string, contentType: string, body: Uint8Array): Promise<{ key: string }>;
  /** As upload, but under a key the caller already handed out (legacy signed URLs). */
  uploadWithKey(key: string, contentType: string, body: Uint8Array): Promise<{ key: string }>;
  /** Short-lived URL a browser can use directly as an image source. */
  signDownload(key: string): Promise<{ url: string; expiresIn: number }>;
  /** Reads the object back through the server, for callers that need the bytes. */
  fetchObject(key: string): Promise<{ body: Uint8Array<ArrayBuffer>; contentType: string }>;
}

/** Keys are generated here, never taken from a device, so nobody can write outside uploads/. */
export function makeKey(fileName: string): string {
  const safe = fileName
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(-80);
  return `uploads/${randomUUID()}/${safe || 'file'}`;
}

export function isValidKey(key: string): boolean {
  return /^uploads\/[0-9a-f-]{36}\/[a-zA-Z0-9._-]{1,80}$/.test(key) && !key.includes('..');
}

export function createFileStorage(r2: NonNullable<Env['r2']>): FileStorage {
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey },
  });

  const uploadWithKey: FileStorage['uploadWithKey'] = async (key, contentType, body) => {
    await client.send(new PutObjectCommand({ Bucket: r2.bucket, Key: key, Body: body, ContentType: contentType }));
    return { key };
  };

  return {
    uploadWithKey,
    upload: async (fileName, contentType, body) => uploadWithKey(makeKey(fileName), contentType, body),
    async signDownload(key) {
      const url = await getSignedUrl(client, new GetObjectCommand({ Bucket: r2.bucket, Key: key }), {
        expiresIn: DOWNLOAD_TTL_SECONDS,
      });
      return { url, expiresIn: DOWNLOAD_TTL_SECONDS };
    },
    async fetchObject(key) {
      const object = await client.send(new GetObjectCommand({ Bucket: r2.bucket, Key: key }));
      if (!object.Body) throw new Error(`No body returned for ${key}`);
      return {
        body: new Uint8Array(await object.Body.transformToByteArray()),
        contentType: object.ContentType ?? 'application/octet-stream',
      };
    },
  };
}
