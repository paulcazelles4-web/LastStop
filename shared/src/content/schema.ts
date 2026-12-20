export type ZoneKind = 'poor' | 'rich' | 'government' | 'secret';

export interface ZoneDef {
  id: string;
  name: string;
  kind: ZoneKind;
  /** Short identity pitch (design reference, not shown in game). */
  identity: string;
  /** Provisional until the owner confirms the zone roster. */
  provisional: boolean;
  /** Hex colours: [sky, key light, accent]. Used by scene builders. */
  palette: [string, string, string];
  /** Name of the zone's state media outlet. */
  media: string;
}

export interface CharacterDef {
  id: string;
  name: string;
  role: string;
  zoneId: string;
  bio: string;
  /** Short personality tags used to write consistent dialogue. */
  traits: string[];
}

export type ItemKind = 'document' | 'tool' | 'key' | 'clothing' | 'consumable' | 'evidence';

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: ItemKind;
}

export interface InfoDef {
  id: string;
  title: string;
  text: string;
  /** Ground truth, used to let the player later learn something was false. */
  truth: boolean;
}
