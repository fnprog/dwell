import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { MAX_UPLOAD_BYTES, createFileStorage, isValidKey, makeKey, type FileStorage } from '../src/files';
import { startServer, TEST_SECRET, type TestServer } from './harness';

let server: TestServer;
let token: string;
let app: ReturnType<typeof createApp>;
let stored: { fileName: string; contentType: string; body: Uint8Array }[] = [];
let proxiedApp: ReturnType<typeof createApp>;

beforeAll(async () => {
  server = await startServer();
  await server.addUser('Fantasy', 'fantasy@example.com', 'correct horse battery');
  const login = await server.app.request('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'fantasy@example.com', password: 'correct horse battery' }),
  });
  token = ((await login.json()) as { token: string }).token;
  // Signing URLs is a local computation, so fake credentials are enough to test the routes.
  const files = createFileStorage({
    accountId: 'acct123',
    accessKeyId: 'AKIAFAKE',
    secretAccessKey: 'fakesecret',
    bucket: 'subrent-test',
  });
  app = createApp({ db: server.handle.db, env: { jwtSecret: TEST_SECRET, corsOrigin: undefined }, files });

  const stub: FileStorage = {
    upload: async (fileName, contentType, body) => {
      stored.push({ fileName, contentType, body });
      return { key: makeKey(fileName) };
    },
    uploadWithKey: async (key, contentType, body) => {
      stored.push({ fileName: key, contentType, body });
      return { key };
    },
    signDownload: (key) => files.signDownload(key),
    fetchObject: async () => ({ body: new TextEncoder().encode('file-bytes'), contentType: 'image/png' }),
  };
  proxiedApp = createApp({ db: server.handle.db, env: { jwtSecret: TEST_SECRET, corsOrigin: undefined }, files: stub });
});

afterAll(async () => {
  await server.close();
});

const post = (body: unknown, auth = true) =>
  app.request('/api/files/sign', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(auth ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });

const put = (path: string, init: { body?: BodyInit; contentType?: string; auth?: boolean } = {}) =>
  proxiedApp.request(path, {
    method: 'PUT',
    headers: {
      ...(init.auth === false ? {} : { authorization: `Bearer ${token}` }),
      ...(init.contentType ? { 'content-type': init.contentType } : {}),
    },
    body: init.body,
  });

describe('file signing', () => {
  it('requires sign-in', async () => {
    expect((await post({ action: 'get', key: makeKey('a.pdf') }, false)).status).toBe(401);
  });

  it('issues a short-lived download URL on R2', async () => {
    const response = await post({ action: 'get', key: makeKey('Lease Agreement (final).pdf') });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { url: string; expiresIn: number };
    const url = new URL(body.url);
    expect(url.hostname).toBe('subrent-test.acct123.r2.cloudflarestorage.com');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
    expect(url.searchParams.get('X-Amz-Signature')).toBeTruthy();
    expect(body.expiresIn).toBe(900);
  });

  it('only signs downloads for keys inside uploads/', async () => {
    const good = makeKey('receipt.jpg');
    expect((await post({ action: 'get', key: good })).status).toBe(200);
    expect((await post({ action: 'get', key: '../secrets/db.sql' })).status).toBe(400);
    expect((await post({ action: 'get', key: 'uploads/../../etc/passwd' })).status).toBe(400);
    expect((await post({ action: 'get', key: 'other-bucket-path/file.pdf' })).status).toBe(400);
  });

  it('reports 503 when file storage is not configured', async () => {
    const response = await server.app.request('/api/files/sign', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'get', key: makeKey('a.pdf') }),
    });
    expect(response.status).toBe(503);
  });
});

describe('proxied uploads', () => {
  it('requires sign-in', async () => {
    const response = await put('/api/files/upload?fileName=a.png', { body: new Uint8Array([1]), contentType: 'image/png', auth: false });
    expect(response.status).toBe(401);
  });

  it('stores the bytes through the API under a server-chosen key', async () => {
    stored = [];
    const bytes = new TextEncoder().encode('png-bytes');
    const response = await put('/api/files/upload?fileName=my%20photo.png', { body: bytes, contentType: 'image/png' });
    expect(response.status).toBe(200);
    const body = (await response.json()) as { key: string };
    expect(body.key).toMatch(/^uploads\/[0-9a-f-]{36}\/my-photo.png$/);
    expect(isValidKey(body.key)).toBe(true);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ fileName: 'my photo.png', contentType: 'image/png' });
    expect(stored[0]?.body).toEqual(bytes);
  });

  it('refuses file types that are not contracts, receipts or photos', async () => {
    const response = await put('/api/files/upload?fileName=run.exe', {
      body: new Uint8Array([1]),
      contentType: 'application/x-msdownload',
    });
    expect(response.status).toBe(400);
  });

  it('refuses empty and oversized files', async () => {
    expect((await put('/api/files/upload?fileName=a.png', { body: new Uint8Array(0), contentType: 'image/png' })).status).toBe(400);
    const big = await put('/api/files/upload?fileName=a.png', {
      body: new Uint8Array(MAX_UPLOAD_BYTES + 1),
      contentType: 'image/png',
    });
    expect(big.status).toBe(413);
  });

  it('reports 503 when file storage is not configured', async () => {
    const response = await server.app.request('/api/files/upload?fileName=a.png', {
      method: 'PUT',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'image/png' },
      body: new Uint8Array([1]),
    });
    expect(response.status).toBe(503);
  });
});

describe('legacy signed uploads', () => {
  it('hands back a proxy URL whose token stores under the promised key', async () => {
    const signed = await post({ action: 'put', fileName: 'site photo.png', contentType: 'image/png' });
    expect(signed.status).toBe(200);
    const { key, url } = (await signed.json()) as { key: string; url: string };
    expect(isValidKey(key)).toBe(true);
    expect(url.startsWith('/api/files/upload?')).toBe(true);

    stored = [];
    const uploaded = await proxiedApp.request(url, {
      method: 'PUT',
      headers: { 'content-type': 'image/png' },
      body: new TextEncoder().encode('png-bytes'),
    });
    expect(uploaded.status).toBe(200);
    expect(((await uploaded.json()) as { key: string }).key).toBe(key);
    expect(stored[0]?.fileName).toBe(key);
  });

  it('refuses a tampered upload token', async () => {
    const signed = await post({ action: 'put', fileName: 'a.png', contentType: 'image/png' });
    const { url } = (await signed.json()) as { url: string };
    const tampered = url.replace(/token=.+$/, 'token=not-a-token');
    const uploaded = await proxiedApp.request(tampered, {
      method: 'PUT',
      headers: { 'content-type': 'image/png' },
      body: new Uint8Array([1]),
    });
    expect(uploaded.status).toBe(401);
  });

  it('refuses unknown actions and bad types on put', async () => {
    expect((await post({ action: 'delete' })).status).toBe(400);
    expect((await post({ action: 'put', fileName: 'run.exe', contentType: 'application/x-msdownload' })).status).toBe(400);
  });
});

describe('proxied downloads', () => {
  it('streams the object back for signed-in callers', async () => {
    const key = makeKey('receipt.png');
    const response = await proxiedApp.request(`/api/files/download?key=${encodeURIComponent(key)}`, {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(await response.text()).toBe('file-bytes');
  });

  it('requires sign-in and a valid key', async () => {
    const key = makeKey('receipt.png');
    const path = `/api/files/download?key=${encodeURIComponent(key)}`;
    expect((await proxiedApp.request(path)).status).toBe(401);
    expect(
      (await proxiedApp.request('/api/files/download?key=../secrets/db.sql', { headers: { authorization: `Bearer ${token}` } })).status,
    ).toBe(400);
  });
});
