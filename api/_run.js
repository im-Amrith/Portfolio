// Adapter: Vercel Node function -> shared handler in server/store.js
import { handle, githubBackend, HttpError } from '../server/store.js';

export async function run(route, req, res) {
  try {
    const out = await handle({
      route,
      method: req.method,
      headers: req.headers,
      body: req.body,
      backend: githubBackend(process.env),
      password: process.env.ADMIN_PASSWORD,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(out.status).json(out.json);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    res.status(status).json({ error: status === 500 && !(err instanceof HttpError) ? 'Server error.' : err.message });
  }
}
