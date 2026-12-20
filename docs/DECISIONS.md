# LAST STOP - Decision log

Legend: **VALIDATED** (given by the project owner, foundation of the universe) /
**PROVISIONAL** (technical or creative choice made by the team, can change) /
**PENDING** (open question for the owner).

## VALIDATED (official foundations)

- Game title: LAST STOP. Main reference: Road 96 (spirit, pacing, journey structure, stylized 3D). No asset, text, music or character is copied; the identity is original.
- First-person, the protagonist is never fully visible; hands only during interactions.
- Runs in a desktop web browser (Three.js, TypeScript). Backend + database for accounts, saves, persistence (Neon PostgreSQL, Railway).
- Interface and dialogues entirely in English; i18n-ready structure.
- Dystopian country split into zones: 5 poor zones (distinct identities), 1 rich zone (only one), 1 government zone (only one). Count of 7 is a working base; never add a second rich or government zone without owner approval.
- Irregular geography: scattered zones, enclaves, no concentric layout, border posts, checkpoints, hidden passages, clandestine routes. Free movement between zones is forbidden; permits required; leaders/privileged agents have special access.
- Secret prison zone: absent from official maps, unknown to the public, people transferred there vanish from registries.
- Protagonist: boy, 19 years old, raised his 16-year-old sister. Orphans. Parents discovered the truth about the system and were secretly executed. The government hunts the protagonist.
- Opening: national announcement on public screens, protagonist declared wanted, agents take the sister to the secret prison zone. Multiple branches.
- The sister is NOT a passive damsel: own personality, goals, fears, decisions, independent actions. Playable sister sequences are a FUTURE feature: architecture must allow it, not implemented yet.
- Non-linear journey of places, trips, encounters, events. Recurring characters with memory, can ally, betray, die, disappear.
- Clandestine informants: can sell true/false info, double agents, recurring contacts, border crossers.
- Zone-specific media with contradictory versions of events.
- Economy: money, purchases, food, transport, lodging, documents, black-market services, information.
- Full decision history (not a morality score): promises, lies, deaths, betrayals, evidence, relations, etc. Many endings, determined by accumulated state, extensible without rewriting.
- **Art direction: graphics must match Road 96's style exactly** (stylised low-poly, flat saturated colours, gradient dusk skies, golden-hour lighting, rounded characters, bloom + colour grade). Original assets only. See `docs/ART_STYLE.md`.
- Player can die; death can be permanent.
- Debug tools for narrative state, branches, reproducible scenarios.

## PROVISIONAL (team choices)

- Monorepo with npm workspaces: `shared` (types + narrative engine, no DOM), `client` (Vite + Three.js), `server` (Express + pg).
- Narrative engine is pure TypeScript and data-driven (`content/` JSON-like TS modules), unit-tested with Vitest.
- Placeholder visuals are procedural low-poly stylized meshes with real lighting/fog; replaceable through an asset registry later.
- Audio is procedural WebAudio for now (no copyrighted assets).
- Saves: server (JWT accounts, multi-slot JSONB) with localStorage fallback when offline.
- Working names of the poor zones (to be confirmed): Dustfields (agriculture), Ironrow (industry), Deepcut (mining), Gridlock (urban), Crossway (logistics).

## PENDING (questions for the owner)

See `docs/NARRATIVE_OPTIONS.md` for options with trade-offs:
1. Journey structure between zones (route-of-stops vs open zones vs fixed chapters).
2. Tone (dark realism with warmth vs Road 96-like satirical mix).
3. How the sister's offscreen life is handled before playable interludes exist.
4. Names and identities of the 7 zones and of the siblings (all working names).
5. Death permanence (soft vs hard).
