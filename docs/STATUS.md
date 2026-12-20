# Honest status (what is real, what is provisional)

Legend: DONE = works and was exercised; PARTIAL = works with limits; PLACEHOLDER = visual/audio stand-in; NOT YET = not built.

## Verified in a real browser (Chromium + WebGL) during development
- Main menu over the live 3D street, New game, Continue, Load, Options, Account, Pause.
- Bulletin cutscene: screens switch to the wanted alert, crowd freezes, camera turns, subtitled lines, Space skips.
- Talking to Tomas with the real interaction ray + E, clicking choices: cap given, relation changed, flags set.
- Opening arrest staging, both approaches (hidden in the courtyard / in the street), choices leading to: key + info,
  death ending, taken together, flee, etc. Death ending card shown. Patrol check -> arrest ending.
- Save to cloud API + autosave local, page reload, Continue restores inventory, relations, flags and the visual world.
- 29 automated tests: 21 engine/content, 4 API, 4 client. `npm run typecheck` clean.

## Systems
| System | State |
|---|---|
| Narrative engine, history, conditions, effects, events, endings | DONE (tested) |
| First-person controller (collision, sprint, bob), hands | DONE (hands only for phone / reach) |
| Interaction system | DONE |
| Dialogue (conditions, costs, locked choices, consequence hints, text variants) | DONE |
| Phone: info with reliability badges, wallet/items, decision log | DONE |
| Money + information economy | PARTIAL: Kip sells info (paid = reliable, haggled = vague); no shops/lodging/transport yet |
| Informants (lie / double agent / memory) | PARTIAL: Kip remembers insults; deceptive info exists as data (`debunk`); full network NOT YET |
| Reputation, wanted level | DONE (wanted drives events, patrols, grade); per-zone reputation NOT YET used |
| Patrol that approaches, checks papers, bribes, chases, arrests | DONE |
| World events reading history (Tomas / Kip betray you if you wronged them) | DONE (2 betrayals + 2 ambient) |
| Saves: accounts, 5 manual slots + autosave, cloud + local | DONE (saving disabled mid-scene on purpose) |
| Debug panel (F3): state, flags, relations, history, event eligibility, dialogue conditions, teleports, sequences, JSON export/import, content validation | DONE |
| Audio | PLACEHOLDER: procedural ambience, footsteps, PA chime + browser speech synthesis; no music yet |
| Moving traffic | PLACEHOLDER: ambient only, no collision |
| Zones other than Gridlock, borders, passages, secret prison, vehicles | NOT YET (data skeleton for the zones exists) |
| Playable sister | NOT YET (architecture prepared) |
| Ending list | PROVISIONAL: 4 early endings for the intro; the engine supports unlimited accumulated endings |
| Rendering performance on real GPUs | Not measured (tested on software rendering only, which is far slower) |

## Known limits
- The end of the prototype ("Chapter 1 complete") is honest: the route out of Gridlock is not built yet.
- Characters use procedural rounded models with a single idle/walk rig; no bespoke animation clips yet.
- Text-to-speech depends on the browser; subtitles always work.
