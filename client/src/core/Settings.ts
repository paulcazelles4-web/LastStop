export interface Settings {
  master: number; // 0..1
  sensitivity: number; // 0.5..2
  subtitles: boolean;
  voice: boolean;
}

const KEY = 'laststop.settings';
const DEFAULTS: Settings = { master: 0.7, sensitivity: 1, subtitles: true, voice: true };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    /* storage unavailable: use defaults */
  }
  return { ...DEFAULTS };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
