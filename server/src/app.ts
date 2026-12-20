import { migrateState } from '@laststop/shared';
import bcrypt from 'bcryptjs';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import type { SaveMeta, Store } from './store';

export interface AppConfig {
  store: Store;
  jwtSecret: string;
  corsOrigins?: string[];
  /** Directory of the built client, served statically when it exists. */
  clientDist?: string;
}

export const MAX_SLOT = 9;

interface AuthedRequest extends Request {
  userId?: number;
}

function validCreds(username: unknown, password: unknown): { username: string; password: string } | string {
  if (typeof username !== 'string' || typeof password !== 'string') return 'username and password are required';
  const u = username.trim();
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(u)) return 'username must be 3-24 characters: letters, digits, _ . -';
  if (password.length < 8 || password.length > 128) return 'password must be 8-128 characters';
  return { username: u, password };
}

function validMeta(m: unknown): SaveMeta | null {
  const x = m as Partial<SaveMeta> | null;
  if (!x || typeof x !== 'object') return null;
  if (typeof x.label !== 'string' || x.label.length > 120) return null;
  if (typeof x.playtimeSec !== 'number' || typeof x.zone !== 'string') return null;
  if (x.thumbnail !== undefined && (typeof x.thumbnail !== 'string' || x.thumbnail.length > 120_000)) return null;
  return { label: x.label, playtimeSec: x.playtimeSec, zone: x.zone, thumbnail: x.thumbnail };
}

export function createApp(cfg: AppConfig) {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin: cfg.corsOrigins && cfg.corsOrigins.length > 0 ? cfg.corsOrigins : true,
      allowedHeaders: ['content-type', 'authorization'],
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  const sign = (id: number, username: string) => jwt.sign({ sub: id, username }, cfg.jwtSecret, { expiresIn: '30d' });

  const auth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const h = req.headers.authorization ?? '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : '';
    try {
      const p = jwt.verify(token, cfg.jwtSecret) as unknown as { sub: number };
      req.userId = Number(p.sub);
      next();
    } catch {
      res.status(401).json({ error: 'not authenticated' });
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, store: cfg.store.kind });
  });

  app.post('/api/auth/register', async (req, res) => {
    const v = validCreds(req.body?.username, req.body?.password);
    if (typeof v === 'string') return res.status(400).json({ error: v });
    const hash = await bcrypt.hash(v.password, 10);
    const user = await cfg.store.createUser(v.username, hash);
    if (!user) return res.status(409).json({ error: 'username already taken' });
    res.status(201).json({ token: sign(user.id, user.username), user: { id: user.id, username: user.username } });
  });

  app.post('/api/auth/login', async (req, res) => {
    const v = validCreds(req.body?.username, req.body?.password);
    if (typeof v === 'string') return res.status(400).json({ error: v });
    const user = await cfg.store.findUser(v.username);
    const ok = user ? await bcrypt.compare(v.password, user.passwordHash) : false;
    if (!user || !ok) return res.status(401).json({ error: 'wrong username or password' });
    res.json({ token: sign(user.id, user.username), user: { id: user.id, username: user.username } });
  });

  app.get('/api/saves', auth, async (req: AuthedRequest, res) => {
    res.json({ saves: await cfg.store.listSaves(req.userId!) });
  });

  app.get('/api/saves/:slot', auth, async (req: AuthedRequest, res) => {
    const slot = Number(req.params.slot);
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return res.status(400).json({ error: 'bad slot' });
    const row = await cfg.store.getSave(req.userId!, slot);
    if (!row) return res.status(404).json({ error: 'empty slot' });
    res.json(row);
  });

  app.put('/api/saves/:slot', auth, async (req: AuthedRequest, res) => {
    const slot = Number(req.params.slot);
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return res.status(400).json({ error: 'bad slot' });
    let state;
    try {
      state = migrateState(req.body?.state);
    } catch (e) {
      return res.status(400).json({ error: `invalid state: ${(e as Error).message}` });
    }
    const meta = validMeta(req.body?.meta);
    if (!meta) return res.status(400).json({ error: 'invalid meta' });
    const player = req.body?.player;
    if (!player || typeof player !== 'object') return res.status(400).json({ error: 'invalid player' });
    const row = await cfg.store.putSave(req.userId!, { slot, state, player, meta });
    res.json({ slot: row.slot, updatedAt: row.updatedAt });
  });

  app.delete('/api/saves/:slot', auth, async (req: AuthedRequest, res) => {
    const slot = Number(req.params.slot);
    if (!Number.isInteger(slot) || slot < 0 || slot > MAX_SLOT) return res.status(400).json({ error: 'bad slot' });
    const ok = await cfg.store.deleteSave(req.userId!, slot);
    res.status(ok ? 200 : 404).json({ deleted: ok });
  });

  if (cfg.clientDist && fs.existsSync(path.join(cfg.clientDist, 'index.html'))) {
    app.use(express.static(cfg.clientDist));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(cfg.clientDist!, 'index.html')));
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
