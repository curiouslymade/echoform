// The dock: the bar at the bottom centre of each page. This file runs the Dark/Light button.
// public/theme.js sets the first theme. A click saves the reader's choice in localStorage "theme".
// Until the reader chooses, the theme follows the device setting.
export function initDock(doc = document, win = window) {
  const button = doc.querySelector('[data-theme-toggle]');
  if (!button) return;
  const root = doc.documentElement;
  const label = button.querySelector('.dock__label');
  const media = win.matchMedia?.('(prefers-color-scheme: dark)');
  const current = () => (root.getAttribute('data-theme') === 'night' ? 'night' : 'day');
  const saved = () => { try { return win.localStorage.getItem('theme'); } catch { return null; } };

  const render = () => {
    const toDark = current() === 'day';
    button.setAttribute('aria-label', toDark ? 'Switch to dark mode' : 'Switch to light mode');
    if (label) label.textContent = toDark ? 'Dark' : 'Light';
  };

  button.addEventListener('click', () => {
    const next = current() === 'day' ? 'night' : 'day';
    root.setAttribute('data-theme', next);
    try { win.localStorage.setItem('theme', next); } catch { /* storage blocked: the choice lasts for this page only */ }
    render();
  });

  media?.addEventListener?.('change', (e) => {
    if (saved() === 'day' || saved() === 'night') return;
    root.setAttribute('data-theme', e.matches ? 'night' : 'day');
    render();
  });

  button.hidden = false;
  render();
}
