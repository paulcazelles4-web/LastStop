import { newGameState } from '@laststop/shared';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { MemoryStore } from '../src/store';

let server: Server;
let base = '';

beforeAll(async () => {
  const app = createApp({ store: new MemoryStore(), jwtSecret: 'test-secret' });
  await new Promise<void>((r) => {
    server = app.listen(0, r);
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

async function call(method: string, url: string, body?: unknown, token?: string) {
  const res = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: (await res.json()) as Record<string, any> };
}

describe('auth + saves', () => {
  it('rejects unauthenticated access', async () => {
    expect((await call('GET', '/api/saves')).status).toBe(401);
  });

  it('registers, rejects duplicates, logs in', async () => {
    const r = await call('POST', '/api/auth/register', { username: 'paul', password: 'hunter2hunter2' });
    expect(r.status).toBe(201);
    expect((await call('POST', '/api/auth/register', { username: 'PAUL', password: 'hunter2hunter2' })).status).toBe(409);
    expect((await call('POST', '/api/auth/login', { username: 'paul', password: 'wrongwrong' })).status).toBe(401);
    expect((await call('POST', '/api/auth/login', { username: 'paul', password: 'hunter2hunter2' })).status).toBe(200);
  });

  it('stores, lists, loads, overwrites and deletes saves per user', async () => {
    const a = (await call('POST', '/api/auth/register', { username: 'alice', password: 'password123' })).json.token;
    const b = (await call('POST', '/api/auth/register', { username: 'bob', password: 'password123' })).json.token;
    const state = newGameState(5);
    state.flags['tomas_helped'] = true;
    const payload = { state, player: { x: 1, y: 2, z: 3, yaw: 0 }, meta: { label: 'Test', playtimeSec: 12, zone: 'gridlock' } };

    expect((await call('PUT', '/api/saves/1', payload, a)).status).toBe(200);
    const list = await call('GET', '/api/saves', undefined, a);
    expect(list.json.saves).toHaveLength(1);
    const loaded = await call('GET', '/api/saves/1', undefined, a);
    expect(loaded.json.state.flags.tomas_helped).toBe(true);

    // another user cannot see it
    expect((await call('GET', '/api/saves/1', undefined, b)).status).toBe(404);

    // overwrite
    state.money = 7;
    await call('PUT', '/api/saves/1', { ...payload, state }, a);
    expect((await call('GET', '/api/saves/1', undefined, a)).json.state.money).toBe(7);

    expect((await call('DELETE', '/api/saves/1', undefined, a)).status).toBe(200);
    expect((await call('GET', '/api/saves/1', undefined, a)).status).toBe(404);
  });

  it('rejects invalid saves and bad slots', async () => {
    const t = (await call('POST', '/api/auth/register', { username: 'carol', password: 'password123' })).json.token;
    const meta = { label: 'x', playtimeSec: 0, zone: 'gridlock' };
    expect((await call('PUT', '/api/saves/1', { state: { nope: true }, player: {}, meta }, t)).status).toBe(400);
    expect((await call('PUT', '/api/saves/99', { state: newGameState(1), player: {}, meta }, t)).status).toBe(400);
  });
});
