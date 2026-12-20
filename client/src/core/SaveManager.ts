import { migrateState, type WorldState } from '@laststop/shared';

export interface PlayerSnapshot {
  x: number;
  z: number;
  yaw: number;
  /** Scene-level progress that is not part of the narrative world state. */
  sceneFlags: Record<string, boolean | number | string>;
}

export interface SaveMeta {
  label: string;
  playtimeSec: number;
  zone: string;
  thumbnail?: string;
}

export interface SaveSlotInfo {
  slot: number;
  meta: SaveMeta;
  updatedAt: string;
  source: 'cloud' | 'local';
}

export interface LoadedSave {
  state: WorldState;
  player: PlayerSnapshot;
  meta: SaveMeta;
}

export const AUTOSAVE_SLOT = 0;
export const MANUAL_SLOTS = [1, 2, 3, 4, 5];

const TOKEN_KEY = 'laststop.token';
const USER_KEY = 'laststop.user';
const localKey = (slot: number) => `laststop.save.${slot}`;

/**
 * Saves go to the server when signed in, otherwise to localStorage. A failed
 * network call falls back to local storage and says so: nothing is silently
 * dropped. Every returned value is what was really stored/loaded.
 */
export class SaveManager {
  token: string | null = null;
  username: string | null = null;

  constructor(private api = '') {
    try {
      this.token = localStorage.getItem(TOKEN_KEY);
      this.username = localStorage.getItem(USER_KEY);
    } catch {
      /* storage unavailable */
    }
  }

  get signedIn(): boolean {
    return !!this.token;
  }

  private async req(method: string, url: string, body?: unknown): Promise<Response> {
    return fetch(this.api + url, {
      method,
      headers: { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async auth(mode: 'login' | 'register', username: string, password: string): Promise<void> {
    const res = await this.req('POST', `/api/auth/${mode}`, { username, password });
    const data = (await res.json().catch(() => ({}))) as { token?: string; user?: { username: string }; error?: string };
    if (!res.ok || !data.token) throw new Error(data.error ?? `server error ${res.status}`);
    this.token = data.token;
    this.username = data.user?.username ?? username;
    try {
      localStorage.setItem(TOKEN_KEY, this.token);
      localStorage.setItem(USER_KEY, this.username);
    } catch {
      /* ignore */
    }
  }

  logout(): void {
    this.token = null;
    this.username = null;
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
  }

  /** Returns where the save actually went. */
  async save(slot: number, state: WorldState, player: PlayerSnapshot, meta: SaveMeta): Promise<'cloud' | 'local'> {
    const local = () => {
      localStorage.setItem(localKey(slot), JSON.stringify({ state, player, meta, updatedAt: new Date().toISOString() }));
      return 'local' as const;
    };
    if (this.token) {
      try {
        const res = await this.req('PUT', `/api/saves/${slot}`, { state, player, meta });
        if (res.status === 401) {
          this.logout();
          throw new Error('session expired, saved locally instead');
        }
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `server error ${res.status}`);
        return 'cloud';
      } catch (e) {
        local();
        throw new Error(`${(e as Error).message}. A copy was kept on this device.`);
      }
    }
    return local();
  }

  async list(): Promise<SaveSlotInfo[]> {
    const out = new Map<number, SaveSlotInfo>();
    for (const slot of [AUTOSAVE_SLOT, ...MANUAL_SLOTS]) {
      try {
        const raw = localStorage.getItem(localKey(slot));
        if (raw) {
          const x = JSON.parse(raw) as { meta: SaveMeta; updatedAt: string };
          out.set(slot, { slot, meta: x.meta, updatedAt: x.updatedAt, source: 'local' });
        }
      } catch {
        /* ignore corrupt entry */
      }
    }
    if (this.token) {
      try {
        const res = await this.req('GET', '/api/saves');
        if (res.ok) {
          const data = (await res.json()) as { saves: { slot: number; meta: SaveMeta; updatedAt: string }[] };
          for (const s of data.saves) {
            const prev = out.get(s.slot);
            if (!prev || prev.updatedAt < s.updatedAt) out.set(s.slot, { ...s, source: 'cloud' });
          }
        }
      } catch {
        /* offline: local only */
      }
    }
    return [...out.values()].sort((a, b) => a.slot - b.slot);
  }

  async load(slot: number): Promise<LoadedSave | null> {
    let best: { state: unknown; player: PlayerSnapshot; meta: SaveMeta; updatedAt: string } | null = null;
    try {
      const raw = localStorage.getItem(localKey(slot));
      if (raw) best = JSON.parse(raw);
    } catch {
      /* ignore */
    }
    if (this.token) {
      try {
        const res = await this.req('GET', `/api/saves/${slot}`);
        if (res.ok) {
          const c = (await res.json()) as NonNullable<typeof best>;
          if (!best || best.updatedAt < c.updatedAt) best = c;
        }
      } catch {
        /* offline */
      }
    }
    if (!best) return null;
    return { state: migrateState(best.state), player: best.player, meta: best.meta };
  }

  async latest(): Promise<SaveSlotInfo | null> {
    const all = await this.list();
    return all.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0] ?? null;
  }

  deleteLocal(slot: number): void {
    try {
      localStorage.removeItem(localKey(slot));
    } catch {
      /* ignore */
    }
  }
}
