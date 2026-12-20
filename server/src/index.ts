import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { createStoreFromEnv } from './store';

const here = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';

let jwtSecret = process.env.JWT_SECRET ?? '';
if (!jwtSecret) {
  if (isProd) {
    console.error('JWT_SECRET is required in production');
    process.exit(1);
  }
  jwtSecret = 'dev-only-secret-change-me';
  console.warn('[server] JWT_SECRET not set: using an insecure development secret');
}

const store = createStoreFromEnv();
if (store.kind === 'memory') {
  console.warn('[server] DATABASE_URL not set: using the in-memory store (saves are lost on restart)');
}
await store.init();

const app = createApp({
  store,
  jwtSecret,
  corsOrigins: process.env.CLIENT_ORIGIN?.split(',').map((s) => s.trim()).filter(Boolean),
  clientDist: path.resolve(here, '../../client/dist'),
});

const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`[server] LAST STOP API listening on :${port} (store: ${store.kind})`));
