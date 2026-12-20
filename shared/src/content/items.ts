import type { InfoDef, ItemDef } from './schema';

export const ITEMS: ItemDef[] = [
  {
    id: 'id_card',
    name: 'Zone ID card',
    description: 'Gridlock residency card. Valid only inside Gridlock. Your face is on the wanted list now.',
    kind: 'document',
  },
  {
    id: 'cap',
    name: 'Worn cap',
    description: "Tomas's spare cap. Pulled low, it breaks up the face on the wanted screens.",
    kind: 'clothing',
  },
  {
    id: 'parents_locker_key',
    name: 'Brass locker key',
    description: "Mira got this to you on purpose. It was your parents'. You do not know which locker it opens yet.",
    kind: 'key',
  },
];

export const INFO: InfoDef[] = [
  {
    id: 'info_wanted_broadcast',
    title: 'You are wanted',
    text: 'The national broadcast names you as a danger to state security. It claims you hide classified information.',
    truth: true,
  },
  {
    id: 'info_checkpoints_ninth',
    title: 'Checkpoints on Ninth',
    text: 'The agents are radioing the checkpoints on Ninth Street. Leaving Gridlock by the main roads is closing fast.',
    truth: true,
  },
  {
    id: 'info_agents_at_building',
    title: 'Agents at your building',
    text: "Kip says four agents and a grey van are at Block 14. The fire-escape alley on the east side avoids the front.",
    truth: true,
  },
  {
    id: 'info_agents_vague',
    title: 'Trouble at Block 14',
    text: 'Kip says there is "something going on" near your block. That is all he gave you for the price.',
    truth: true,
  },
  {
    id: 'info_transfer_41c',
    title: 'Transfer Order 41-C',
    text: "Overheard: Mira's registry entry closes at 05:00 under Transfer Order 41-C. After that she officially no longer exists.",
    truth: true,
  },
  {
    id: 'info_van_eastgate',
    title: 'The grey van heads to Eastgate',
    text: 'The dispatch tag on the van reads "Depot 12 - Eastgate". Eastgate is a border post.',
    truth: true,
  },
  {
    id: 'info_official_story_relocation',
    title: 'Official story: "administrative relocation"',
    text: 'Hale called it an administrative relocation and promised she would be well treated. Nobody in this street believes that word.',
    truth: false,
  },
  {
    id: 'info_passeurs_exist',
    title: 'People who cross the lines',
    text: 'Kip hinted at people who can move between zones, for a price. Find him again when you want out.',
    truth: true,
  },
  {
    id: 'info_footage_exists',
    title: 'Someone filmed it',
    text: 'A kid in a window filmed the arrest. If that footage survives, it is proof the Bureau takes citizens off the street.',
    truth: true,
  },
  {
    id: 'doc_courier_ninth',
    title: 'Gridlock Courier: "Ninth Street closed for repairs"',
    text: 'The official paper says Ninth Street is closed for "pavement works". Combined with the radio chatter, it looks like a checkpoint.',
    truth: false,
  },
  {
    id: 'rumor_checkpoints_tightening',
    title: 'Rumour: checkpoints tightening',
    text: 'Tomas says crowds have been turned back at the tram interchange all week. He heard it from a driver, so take it with salt.',
    truth: true,
  },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const INFO_BY_ID: Record<string, InfoDef> = Object.fromEntries(INFO.map((i) => [i.id, i]));
