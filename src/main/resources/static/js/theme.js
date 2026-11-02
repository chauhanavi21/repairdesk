/**
 * Theme preference: 'system' (default), 'light' or 'dark'.
 * Stored in localStorage; applied via <html data-theme>. 'system' removes the attribute
 * so the prefers-color-scheme media query in tokens.css decides.
 */
const KEY = 'repairdesk-theme';
const MODES = ['system', 'light', 'dark'];

export function getTheme() {
  try {
    const v = localStorage.getItem(KEY);
    return MODES.includes(v) ? v : 'system';
  } catch {
    return 'system';
  }
}

export function applyTheme(mode = getTheme()) {
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0e1424' : '#f4f6fb');
}

export function setTheme(mode) {
  try {
    if (mode === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, mode);
  } catch {
    /* private mode: the choice still applies for this session */
  }
  applyTheme(mode);
}

/** Cycle system -> light -> dark -> system. Returns the new mode. */
export function cycleTheme() {
  const next = MODES[(MODES.indexOf(getTheme()) + 1) % MODES.length];
  setTheme(next);
  return next;
}

export const themeLabel = (mode) =>
  ({ system: 'Theme: match system', light: 'Theme: light', dark: 'Theme: dark' })[mode];

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => getTheme() === 'system' && applyTheme());
