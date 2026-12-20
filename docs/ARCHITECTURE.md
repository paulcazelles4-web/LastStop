# Architecture

## Principles
1. **Story is data, code is systems.** Nothing of the story lives in game code. Dialogues, events, endings, items,
   information and zones are TypeScript data modules in `shared/src/content/`, validated by `validateContent()`.
2. **One serialisable `WorldState`** is the single source of truth (flags, money, inventory, relations, character
   status + per-character memory, knowledge with reliability, reputation, wanted level, full decision `history`,
   fired events, seen dialogue nodes, death, ending). Saves are this object as JSON.
3. **The engine has no DOM and no Three.js** (`shared/src/engine`). It is unit-tested and reusable on the server.
4. **Conditions and effects are declarative** (`Condition`, `Effect` unions). A dialogue choice can require money,
   an item, a piece of reliable information, a relation threshold, a past event (`history` tag), etc.
   Effects mutate the state and may emit `signal`s that the game executes (PA message, spawn patrol...).
5. **History, not a morality score.** Every meaningful act is `record`ed with kind, characters and tags.
   Later content queries it (`{ t: 'history', tag: 'lied_to:hale' }`), so a betrayed character stays betrayed.

## Narrative engine (shared/src/engine)
| File | Role |
|---|---|
| `types.ts` | WorldState, Condition, Effect, DialogueGraph, GameEvent, EndingDef |
| `conditions.ts` | `evaluate()` and `describe()` (human-readable, used by the debug panel) |
| `effects.ts` | `applyEffects()` (clamped relations, money floor, learn/debunk, death, ending, signals) |
| `dialogue.ts` | `DialogueRunner` (router nodes, conditional text variants, costs, locks, hints), `validateGraph()` |
| `director.ts` | `pickEvent()` deterministic weighted choice by seed + history, `fireEvent()`, `resolveEnding()` |
| `state.ts` | `createWorldState`, `migrateState` (versioned saves) |

## How to add content (no engine change needed)
- **A character**: add to `content/characters.ts`; a dialogue graph in `content/dialogues/<id>.ts`; register it in `DIALOGUES`.
- **A scene/zone**: add a builder in `client/src/scenes/`, a zone in `content/zones.ts` (the validator protects the 5 poor / 1 rich / 1 government rule).
- **An event**: append to `content/events.ts` with a `when` condition (can read the whole history).
- **An ending**: append to `content/endings.ts`. Scripted (reached by an `ending` effect) or accumulated (`when` over the whole state, resolved by `resolveEnding`).
- **Information**: add to `content/items.ts` (`INFO`) with a truth value; sources give reliability; `debunk` marks it false later.
- **A language**: UI in `client/src/i18n` (key table), story text can get per-language overlays keyed by node id.

## Client
- `game/Game.ts` is the orchestrator (modes: menu, play, dialogue, cutscene, phone, reader, paused, ended). It owns
  rendering, input, saves, the dialogue UI loop and signal handling.
- **Sequence directors** (`Announcement`, `SisterScene`, `Patrol`) stage cutscenes in the 3D world and talk to the game only through
  the `GameContext` interface, so new sequences can be added without touching `Game`.
- `systems/Interaction.ts`: centre-screen raycast, every usable object is a registered `Interactable`.
- `world/style.ts`: the art direction in code (sky dome, golden-hour lighting rig, bloom + colour grade). `docs/ART_STYLE.md` is the rulebook.
- Placeholder models are procedural; to replace one with a glTF, change only its builder function.

## Backend
Express API: `POST /api/auth/register|login` (bcrypt, JWT), `GET/PUT/DELETE /api/saves/:slot` (slots 0-9, JSONB).
`PgStore` (Neon) and `MemoryStore` share a `Store` interface. The client falls back to localStorage and reports where each save went.

## Prepared for later (not implemented)
- **Playable sister**: characters are ids in the state with their own `memory`, `status`, `zoneId`, and the opening already records
  Mira's independent actions (`mira_made_opening`, `mira_left_key`). A future "viewpoint" can switch the active protagonist id.
- **Zone-specific media**: `ZoneDef.media` and `DOCUMENTS` (one state paper exists). Contradictory versions per zone are the next content pass.
- **Border/permit/informant systems**: state has `reputation`, `knowledge` (with reliability), items (documents). Dedicated rule modules come with the first border zone.
