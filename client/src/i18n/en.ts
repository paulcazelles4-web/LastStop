/**
 * English strings for all UI text. To add a language, create `fr.ts` with the
 * same keys and register it in i18n/index.ts. Dialogue/story text lives in
 * shared/src/content and will get per-language overlay files keyed by node id.
 */
export const en = {
  'menu.title': 'LAST STOP',
  'menu.tagline': 'Every route ends somewhere. Not every route lets you leave.',
  'menu.continue': 'Continue',
  'menu.new': 'New game',
  'menu.load': 'Load game',
  'menu.account': 'Account',
  'menu.options': 'Options',
  'menu.back': 'Back',
  'menu.footer': 'Early build - Chapter 1 prototype',

  'pause.resume': 'Resume',
  'pause.save': 'Save game',
  'pause.load': 'Load game',
  'pause.options': 'Options',
  'pause.quit': 'Quit to menu',
  'pause.click': 'Click to return to the street',

  'hud.interact': 'E',
  'hud.phone': 'Phone',
  'hud.controls': 'WASD move   Shift run   E interact   Tab phone   Esc pause',

  'save.slot': 'Slot {n}',
  'save.auto': 'Autosave',
  'save.empty': 'Empty',
  'save.saved': 'Game saved',
  'save.failed': 'Could not save: {why}',
  'save.local': 'Saved on this device (sign in to sync online)',
  'save.busy': 'You cannot save in the middle of a scene',
  'save.loaded': 'Game loaded',
  'save.none': 'No save found',

  'account.title': 'Account',
  'account.desc': 'Sign in to keep your saves online. Without an account saves stay on this device.',
  'account.username': 'Username',
  'account.password': 'Password',
  'account.login': 'Sign in',
  'account.register': 'Create account',
  'account.logout': 'Sign out',
  'account.signedin': 'Signed in as {name}',
  'account.offline': 'Server unreachable. Saves stay on this device.',

  'options.title': 'Options',
  'options.master': 'Master volume',
  'options.sens': 'Mouse sensitivity',
  'options.subtitles': 'Subtitles',
  'options.voice': 'Announcer voice (browser speech)',
  'options.on': 'On',
  'options.off': 'Off',

  'phone.info': 'Notes',
  'phone.wallet': 'Wallet',
  'phone.log': 'Log',
  'phone.nothing': 'Nothing yet.',
  'phone.credits': '{n} credits',
  'phone.reliable': 'Source: {src}',
  'phone.unsure': 'Unconfirmed - {src}',
  'phone.false': 'Proven false',
  'phone.wanted': 'Bureau attention',

  'learn.new': 'New information',
  'item.new': 'Item added',

  'dialogue.continue': 'Continue',
  'dialogue.end': 'Leave',

  'ending.title': 'The road stops here',
  'ending.again': 'Back to menu',
  'ending.load': 'Load a save',
  'death.title': 'You are dead',

  'chapter.title': 'Chapter 1 complete',
  'chapter.sub': 'The route out of Gridlock is not built yet in this prototype. The next stops will be added chapter by chapter.',
  'chapter.continue': 'Keep exploring the street',

  'interact.talk': 'Talk',
  'interact.read': 'Read',
  'interact.look': 'Look',
  'interact.use': 'Use',
} as const;

export type StringKey = keyof typeof en;
