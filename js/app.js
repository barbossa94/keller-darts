// Hash router. Each screen exports render(view, param) and may return a cleanup function.
import * as db from './db.js';
import { setSound, setHaptics, pressFeedback } from './fx.js';
import { t, getLang, setLang } from './i18n.js';
import * as home from './ui/home.js';
import * as players from './ui/players.js';
import * as profile from './ui/profile.js';
import * as setup from './ui/setup.js';
import * as play from './ui/play.js';
import * as board from './ui/board.js';
import * as settings from './ui/settings.js';

const routes = { '': home, players, player: profile, setup, play, board, settings };
const view = document.getElementById('view');
let cleanup = null;

// Static texts in index.html carry data-i18n with their English key.
function translateShell() {
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-lang]').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  document.title = t('Basement Darts');
}

async function route() {
  const [name, param] = location.hash.replace(/^#\/?/, '').split('/');
  const screen = routes[name] || home;
  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }
  document.getElementById('overlay-root').innerHTML = '';
  document.body.classList.toggle('playing', screen === play);
  document.querySelectorAll('[data-nav]').forEach((a) => {
    a.classList.toggle('active', a.dataset.nav === (name || 'home') || (name === 'player' && a.dataset.nav === 'players'));
  });
  view.innerHTML = '';
  window.scrollTo(0, 0);
  cleanup = (await screen.render(view, param)) || null;
}

document.querySelectorAll('[data-lang]').forEach((b) => (b.onclick = () => {
  if (b.dataset.lang === getLang()) return;
  setLang(b.dataset.lang);
  translateShell();
  route();
}));

window.addEventListener('hashchange', route);
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('button, a.btn, .nav a, .player-card, .mini-row, tr[data-id], label.btn');
  if (el && !el.disabled) pressFeedback(el);
}, { passive: true });
(async () => {
  translateShell();
  const cfg = await db.settings();
  setSound(cfg.sound);
  setHaptics(cfg.haptics);
  db.persist();
  await route();
  window.__kdReady = true;
})().catch((e) => window.__kdFail && window.__kdFail(e && e.message));

// Updates: look for a new release on every start and whenever the app comes back to the
// screen. When a new version has fully downloaded and takes over, reload once to show it.
// (Players and games live in IndexedDB, an update never touches them.)
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    // Never reload in the middle of typing a score: wait until the play screen is left or idle.
    const go = () => location.reload();
    if (location.hash.startsWith('#/play')) setTimeout(go, 1500); else go();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
