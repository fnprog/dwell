import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { PushChange, PushResponse } from '@subrent/shared';
import { LoginLimiter, issueUploadToken, login, requireAuth, requireAuthOrUploadToken, verifyUploadToken, type AuthVariables } from './auth';
import type { Db } from './db';
import type { Env } from './env';
import { ALLOWED_CONTENT_TYPES, MAX_UPLOAD_BYTES, isValidKey, makeKey, type FileStorage } from './files';
import { applyPush, pullChanges } from './sync';

const MAX_PUSH_CHANGES = 200;
const DEFAULT_PULL_LIMIT = 500;
const MAX_PULL_LIMIT = 1000;

export interface AppDeps {
  db: Db;
  env: Pick<Env, 'jwtSecret' | 'corsOrigin'>;
  files: FileStorage | null;
}

export function createApp({ db, env, files }: AppDeps) {
  const app = new Hono<{ Variables: AuthVariables }>();
  const limiter = new LoginLimiter();
  const auth = requireAuth(env.jwtSecret);
  const authOrUploadToken = requireAuthOrUploadToken(env.jwtSecret);

  app.use('*', secureHeaders());
  if (env.corsOrigin) {
    app.use('/api/*', cors({ origin: env.corsOrigin, allowHeaders: ['authorization', 'content-type'] }));
  }

  app.get('/api/health', (c) => c.json({ ok: true }));

  app.post('/api/auth/login', async (c) => {
    const body = await c.req.json().catch(() => null);
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!email || !password) return c.json({ error: 'email and password are required' }, 400);
    if (limiter.isBlocked(email)) return c.json({ error: 'too many attempts, try again later' }, 429);

    const result = await login(db, env.jwtSecret, email, password);
    if (!result) {
      limiter.recordFailure(email);
      return c.json({ error: 'wrong email or password' }, 401);
    }
    limiter.reset(email);
    return c.json(result);
  });

  app.get('/api/auth/me', auth, (c) => c.json({ user: c.get('user') }));

  app.post('/api/sync/push', auth, async (c) => {
    const user = c.get('user');
    if (user.role !== 'owner') return c.json({ error: 'forbidden' }, 403);

    const body = await c.req.json().catch(() => null);
    const changes = body?.changes as PushChange[] | undefined;
    if (!Array.isArray(changes)) return c.json({ error: 'changes must be an array' }, 400);
    if (changes.length > MAX_PUSH_CHANGES) {
      return c.json({ error: `at most ${MAX_PUSH_CHANGES} changes per push` }, 413);
    }

    const results = await applyPush(db, user.id, changes);
    const response: PushResponse = { results };
    return c.json(response);
  });

  app.get('/api/sync/pull', auth, async (c) => {
    const user = c.get('user');
    if (user.role !== 'owner') return c.json({ error: 'forbidden' }, 403);

    const since = Number(c.req.query('since') ?? 0);
    const limit = Number(c.req.query('limit') ?? DEFAULT_PULL_LIMIT);
    if (!Number.isSafeInteger(since) || since < 0) return c.json({ error: 'invalid since' }, 400);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PULL_LIMIT) {
      return c.json({ error: `limit must be 1 to ${MAX_PULL_LIMIT}` }, 400);
    }
    return c.json(await pullChanges(db, since, limit));
  });

  // Uploads go through the API rather than straight to R2: a browser PUT to R2 needs a
  // bucket CORS policy for its preflight, and without one the upload dies with a 403
  // before any bytes move. The API has the credentials either way.
  app.put('/api/files/upload', authOrUploadToken, async (c) => {
    if (!files) return c.json({ error: 'file storage is not configured' }, 503);
    const fileName = c.req.query('fileName') ?? '';
    const contentType = ((c.req.header('content-type') ?? '').split(';')[0] ?? '').trim().toLowerCase();
    // Legacy bundles upload with a scoped token instead of a bearer header; the token
    // pins the key and content type the file must be stored under.
    const uploadToken = c.req.header('authorization') ? null : await verifyUploadToken(c.req.query('token') ?? '', env.jwtSecret);
    if (!uploadToken && !fileName) return c.json({ error: 'fileName is required' }, 400);
    if (uploadToken && contentType !== uploadToken.contentType) {
      return c.json({ error: 'contentType does not match the upload token' }, 400);
    }
    if (!(ALLOWED_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      return c.json({ error: `contentType must be one of: ${ALLOWED_CONTENT_TYPES.join(', ')}` }, 400);
    }
    const declared = Number(c.req.header('content-length') ?? Number.NaN);
    if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
      return c.json({ error: 'file is too large (10 MB max)' }, 413);
    }
    const body = new Uint8Array(await c.req.arrayBuffer());
    if (body.byteLength === 0) return c.json({ error: 'empty file' }, 400);
    if (body.byteLength > MAX_UPLOAD_BYTES) return c.json({ error: 'file is too large (10 MB max)' }, 413);
    try {
      return c.json(await (uploadToken ? files.uploadWithKey(uploadToken.key, contentType, body) : files.upload(fileName, contentType, body)));
    } catch (error) {
      console.error('file upload failed', error);
      return c.json({ error: 'file storage did not accept the upload' }, 502);
    }
  });

  app.get('/api/files/download', auth, async (c) => {
    if (!files) return c.json({ error: 'file storage is not configured' }, 503);
    const key = c.req.query('key') ?? '';
    if (!isValidKey(key)) return c.json({ error: 'invalid key' }, 400);
    try {
      const file = await files.fetchObject(key);
      return c.body(file.body, 200, { 'content-type': file.contentType });
    } catch (error) {
      console.error('file download failed', error);
      return c.json({ error: 'file storage did not return the file' }, 502);
    }
  });

  app.post('/api/files/sign', auth, async (c) => {
    if (!files) return c.json({ error: 'file storage is not configured' }, 503);
    const body = await c.req.json().catch(() => null);

    if (body?.action === 'get') {
      const key = typeof body.key === 'string' ? body.key : '';
      if (!isValidKey(key)) return c.json({ error: 'invalid key' }, 400);
      return c.json(await files.signDownload(key));
    }

    // Legacy bundles still ask for a presigned upload URL. Hand back one that points
    // at the proxy upload route instead of R2, with a token scoped to the key we
    // return here, so their uploads land under exactly that key. See auth.ts.
    if (body?.action === 'put') {
      const fileName = typeof body.fileName === 'string' ? body.fileName : '';
      const contentType = typeof body.contentType === 'string' ? body.contentType : '';
      if (!fileName) return c.json({ error: 'fileName is required' }, 400);
      if (!(ALLOWED_CONTENT_TYPES as readonly string[]).includes(contentType)) {
        return c.json({ error: `contentType must be one of: ${ALLOWED_CONTENT_TYPES.join(', ')}` }, 400);
      }
      const key = makeKey(fileName);
      const uploadToken = await issueUploadToken(key, contentType, c.get('user').id, env.jwtSecret);
      const url = `/api/files/upload?fileName=${encodeURIComponent(fileName)}&token=${uploadToken}`;
      return c.json({ key, url, expiresIn: 900 });
    }

    return c.json({ error: 'action must be get or put' }, 400);
  });

  return app;
}

export type App = ReturnType<typeof createApp>;
