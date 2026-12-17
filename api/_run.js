// Adapter: Vercel Node function -> shared handler in server/store.js
import { handle, githubBackend, attemptStore, clientIp, HttpError } from '../server/store.js';

// one store per warm instance (Redis-backed when KV_REST_API_* are set)
const attempts = attemptStore(process.env);

export async function run(route, req, res) {
  try {
    const out = await handle({
      route,
      method: req.method,
      headers: req.headers,
      body: req.body,
      backend: githubBackend(process.env),
      password: process.env.ADMIN_PASSWORD,
      attempts,
      ip: clientIp(req.headers, req.socket?.remoteAddress),
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(out.status).json(out.json);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    res.setHeader('Cache-Control', 'no-store');
    if (err.extra?.retryAfter) res.setHeader('Retry-After', String(err.extra.retryAfter));
    res.status(status).json({
      error: status === 500 && !(err instanceof HttpError) ? 'Server error.' : err.message,
      ...(err instanceof HttpError ? err.extra : {}),
    });
  }
}
