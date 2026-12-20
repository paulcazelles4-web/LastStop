import pg from 'pg';

export interface UserRow {
  id: number;
  username: string;
  passwordHash: string;
}

export interface SaveMeta {
  label: string;
  playtimeSec: number;
  zone: string;
  thumbnail?: string;
}

export interface SaveRow {
  slot: number;
  state: unknown;
  player: unknown;
  meta: SaveMeta;
  updatedAt: string;
}

export interface Store {
  readonly kind: 'memory' | 'postgres';
  init(): Promise<void>;
  createUser(username: string, passwordHash: string): Promise<UserRow | null>;
  findUser(username: string): Promise<UserRow | null>;
  listSaves(userId: number): Promise<Omit<SaveRow, 'state' | 'player'>[]>;
  getSave(userId: number, slot: number): Promise<SaveRow | null>;
  putSave(userId: number, save: Omit<SaveRow, 'updatedAt'>): Promise<SaveRow>;
  deleteSave(userId: number, slot: number): Promise<boolean>;
  close(): Promise<void>;
}

/** Dev / test store. Data is lost when the process stops. */
export class MemoryStore implements Store {
  readonly kind = 'memory' as const;
  private users = new Map<string, UserRow>();
  private saves = new Map<string, SaveRow>();
  private nextId = 1;

  async init(): Promise<void> {}

  async createUser(username: string, passwordHash: string): Promise<UserRow | null> {
    const key = username.toLowerCase();
    if (this.users.has(key)) return null;
    const row = { id: this.nextId++, username, passwordHash };
    this.users.set(key, row);
    return row;
  }

  async findUser(username: string): Promise<UserRow | null> {
    return this.users.get(username.toLowerCase()) ?? null;
  }

  async listSaves(userId: number) {
    return [...this.saves.entries()]
      .filter(([k]) => k.startsWith(`${userId}:`))
      .map(([, v]) => ({ slot: v.slot, meta: v.meta, updatedAt: v.updatedAt }))
      .sort((a, b) => a.slot - b.slot);
  }

  async getSave(userId: number, slot: number) {
    return this.saves.get(`${userId}:${slot}`) ?? null;
  }

  async putSave(userId: number, save: Omit<SaveRow, 'updatedAt'>) {
    const row: SaveRow = { ...save, updatedAt: new Date().toISOString() };
    this.saves.set(`${userId}:${save.slot}`, row);
    return row;
  }

  async deleteSave(userId: number, slot: number) {
    return this.saves.delete(`${userId}:${slot}`);
  }

  async close(): Promise<void> {}
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (lower(username));
CREATE TABLE IF NOT EXISTS saves (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  state JSONB NOT NULL,
  player JSONB NOT NULL,
  meta JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, slot)
);
`;

/** Production store (Neon PostgreSQL via DATABASE_URL). */
export class PgStore implements Store {
  readonly kind = 'postgres' as const;
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({
      connectionString,
      ssl: /sslmode=disable/.test(connectionString) ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }

  async init(): Promise<void> {
    await this.pool.query(SCHEMA);
  }

  async createUser(username: string, passwordHash: string) {
    try {
      const r = await this.pool.query('INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id', [
        username,
        passwordHash,
      ]);
      return { id: r.rows[0].id as number, username, passwordHash };
    } catch (e) {
      if ((e as { code?: string }).code === '23505') return null;
      throw e;
    }
  }

  async findUser(username: string) {
    const r = await this.pool.query('SELECT id, username, password_hash FROM users WHERE lower(username) = lower($1)', [
      username,
    ]);
    const row = r.rows[0];
    return row ? { id: row.id as number, username: row.username as string, passwordHash: row.password_hash as string } : null;
  }

  async listSaves(userId: number) {
    const r = await this.pool.query('SELECT slot, meta, updated_at FROM saves WHERE user_id = $1 ORDER BY slot', [userId]);
    return r.rows.map((x) => ({ slot: x.slot as number, meta: x.meta as SaveMeta, updatedAt: new Date(x.updated_at).toISOString() }));
  }

  async getSave(userId: number, slot: number) {
    const r = await this.pool.query('SELECT slot, state, player, meta, updated_at FROM saves WHERE user_id = $1 AND slot = $2', [
      userId,
      slot,
    ]);
    const x = r.rows[0];
    return x
      ? { slot: x.slot as number, state: x.state, player: x.player, meta: x.meta as SaveMeta, updatedAt: new Date(x.updated_at).toISOString() }
      : null;
  }

  async putSave(userId: number, save: Omit<SaveRow, 'updatedAt'>) {
    const r = await this.pool.query(
      `INSERT INTO saves (user_id, slot, state, player, meta, updated_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (user_id, slot) DO UPDATE SET state = $3, player = $4, meta = $5, updated_at = now()
       RETURNING updated_at`,
      [userId, save.slot, JSON.stringify(save.state), JSON.stringify(save.player), JSON.stringify(save.meta)],
    );
    return { ...save, updatedAt: new Date(r.rows[0].updated_at).toISOString() };
  }

  async deleteSave(userId: number, slot: number) {
    const r = await this.pool.query('DELETE FROM saves WHERE user_id = $1 AND slot = $2', [userId, slot]);
    return (r.rowCount ?? 0) > 0;
  }

  async close() {
    await this.pool.end();
  }
}

export function createStoreFromEnv(env: NodeJS.ProcessEnv = process.env): Store {
  if (env.DATABASE_URL) return new PgStore(env.DATABASE_URL);
  return new MemoryStore();
}
