# LAST STOP

First-person narrative journey game for the browser (Three.js + TypeScript). A 19-year-old is hunted by a regime that
divides the country into zones; his 16-year-old sister is taken to a secret prison zone. Reference: Road 96 (spirit,
structure and **graphic style**), with 100% original assets, characters, texts and music.

Docs: [`docs/DECISIONS.md`](docs/DECISIONS.md) (validated / provisional / pending) -
[`docs/ART_STYLE.md`](docs/ART_STYLE.md) - [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) -
[`docs/STATUS.md`](docs/STATUS.md) (what is really implemented) - [`docs/NARRATIVE_OPTIONS.md`](docs/NARRATIVE_OPTIONS.md)

## Run it

Requirements: Node 20+.

```bash
npm install
npm run build --workspace client     # builds the game
npm run start --workspace server     # serves game + API on http://localhost:3001
```

Development (hot reload): `npm run dev:server` and `npm run dev:client` in two terminals, then open http://localhost:5173.

Without `DATABASE_URL` the server uses an in-memory store (accounts/saves lost on restart; local saves in the browser
still work). For production, copy `server/.env.example`, set `DATABASE_URL` (Neon PostgreSQL) and `JWT_SECRET`.
Tables are created automatically. `railway.json` is provided for Railway.

Checks: `npm run typecheck` and `npm test` (engine, API and client tests).

## Controls
WASD move - Shift run - mouse look - E interact - Tab phone - Esc pause - **F3 debug panel** - Space skip bulletin / advance dialogue - 1-4 pick a choice.

## Project layout
```
shared/            pure TypeScript, no DOM: narrative engine + all story data
  src/engine/      WorldState, conditions, effects, dialogue runner, event director, endings
  src/content/     zones, characters, items & information, dialogues/, events, endings, documents
client/            Vite + Three.js
  src/scenes/      level builders (GridlockStreet)      src/world/   style, textures, props, NPCs
  src/systems/     player controller, hands, interaction  src/game/  Game + sequence directors
  src/ui/          menus, dialogue, phone, HUD, reader   src/debug/  F3 developer panel
  src/audio/       procedural WebAudio                    src/i18n/   UI strings (English)
server/            Express + PostgreSQL (accounts, multi-slot saves)
docs/
```
