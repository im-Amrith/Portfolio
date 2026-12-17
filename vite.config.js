import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { handle, localBackend, attemptStore, clientIp, HttpError } from './server/store.js'

// Dev-only: serve /api/* from the local disk so the admin panel works with `npm run dev`.
// In production the same routes are served by the Vercel functions in /api.
function localAdminApi(password) {
  return {
    name: 'local-admin-api',
    apply: 'serve',
    configureServer(server) {
      const backend = localBackend(server.config.root)
      const attempts = attemptStore(process.env)
      server.middlewares.use('/api', (req, res) => {
        let raw = ''
        req.on('data', (c) => (raw += c))
        req.on('end', async () => {
          const send = (status, json) => {
            res.statusCode = status
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify(json))
          }
          try {
            const route = req.url.split('?')[0].replace(/^\//, '')
            const out = await handle({
              route,
              method: req.method,
              headers: req.headers,
              body: raw ? JSON.parse(raw) : undefined,
              backend,
              password,
              attempts,
              ip: clientIp(req.headers, req.socket.remoteAddress),
            })
            send(out.status, out.json)
          } catch (err) {
            send(err instanceof HttpError ? err.status : 500, { error: err.message, ...(err.extra || {}) })
          }
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), localAdminApi(env.ADMIN_PASSWORD || 'admin')],
    build: {
      rollupOptions: {
        output: { manualChunks: { three: ['three'], motion: ['gsap', 'lenis', '@gsap/react'] } },
      },
    },
  }
})
