import * as db from '../db.js';
import { compute, fmt1, byRanking, PRIOR_LEGS, ROOKIE_LEGS } from '../stats.js';
import { t } from '../i18n.js';
import { html, esc, avatar, $$, modal } from './common.js';

// short: header on narrow screens; info: what the column means (shown when its name is tapped)
const COLS = [
  { key: 'games', label: 'Games', short: 'G', info: 'Finished games this player took part in.' },
  { key: 'wins', label: 'Wins', short: 'W', info: 'Games this player won (the whole match, not single legs).' },
  { key: 'winRate', label: 'Win %', short: '%', fmt: (v) => `${Math.round(v * 100)}%`, info: 'Share of games won: wins divided by games.' },
  { key: 'avg', label: '3-dart avg', short: 'Avg', fmt: fmt1, info: 'Average points per turn of three darts, over every dart thrown. 60 means a typical turn scores 60.' },
  { key: 'rating', label: 'Rating', short: 'Rating', fmt: fmt1, cls: 'rating', info: 'RATING_EXPLAIN' },
  { key: 'bestVisit', label: 'Max 3-dart', short: 'Max', info: 'Highest total of the three darts of one turn. 180 is the maximum (three triple 20s).' },
  { key: 'bestCheckout', label: 'Best out', short: 'Out', fmt: (v) => v || '-', info: 'Highest score finished in one turn, the points that were left when the player checked out. 170 is the maximum.' },
  { key: 'max', label: '180s', short: '180', info: 'Turns with three triple 20s.' },
];

let sortKey = 'rating';
let range = 'all';

export async function render(view) {
  const [games, pm] = await Promise.all([db.finishedGames(), db.playerMap()]);

  const draw = () => {
    const since = range === 'year' ? new Date(new Date().getFullYear(), 0, 1).getTime() : 0;
    const { per, houseAvg, totalGames } = compute(games, { since });
    const rows = [...per.values()].filter((s) => pm.get(s.id) && !pm.get(s.id).archived && s.games > 0).sort(sortKey === 'rating' ? byRanking : (a, b) => b[sortKey] - a[sortKey] || b.rating - a.rating);

    view.innerHTML = html`
      <div class="spread" style="margin-bottom:20px">
        <h1 class="page-title">${t('Leaderboard')}</h1>
        <div class="seg" id="range"><button data-r="all" class="${range === 'all' ? 'on' : ''}">${t('All time')}</button><button data-r="year" class="${range === 'year' ? 'on' : ''}">${new Date().getFullYear()}</button></div>
      </div>
      ${rows.length ? html`
        <div class="board-wrap"><table class="board">
          <thead><tr><th class="l">#</th><th class="l">${t('Player')}</th>${COLS.map((c) => `<th data-s="${c.key}" class="${sortKey === c.key ? 'on' : ''}"><i class="info-i" aria-label="${t('Info')}">i</i><span class="full">${t(c.label)}</span><span class="short">${t(c.short)}</span>${sortKey === c.key ? '▾' : ''}</th>`)}</tr></thead>
          <tbody>${rows.map((s, i) => {
            const p = pm.get(s.id);
            return html`<tr class="top${i + 1}" data-id="${s.id}"><td class="rank">${i + 1}</td>
              <td class="l"><div class="who">${avatar(p)}<span>${esc(p.name)}${s.rookie ? `<span class="tag rookie">${t('Rookie')}</span>` : ''}</span></div></td>
              ${COLS.map((c) => `<td class="${c.cls || ''}">${c.fmt ? c.fmt(s[c.key]) : s[c.key]}</td>`)}</tr>`;
          })}</tbody>
        </table></div>
        <p class="explain" style="margin-top:12px">${t('Tap ⓘ or a column name to see how it is calculated.')}</p>
        <p class="explain" style="margin-top:8px">
          <b class="brass">${t('How the rating works.')}</b>
          ${t('RATING_EXPLAIN', { k: PRIOR_LEGS, avg: fmt1(houseAvg), r: ROOKIE_LEGS, g: totalGames })}
        </p>`
      : `<div class="empty-state"><h2>${t('No games yet')}</h2><p>${t('Finish a game and the leaderboard fills up.')}</p><a class="btn btn-primary btn-lg" href="#/setup">${t('New 301 game')}</a></div>`}`;

    $$('[data-s]', view).forEach((th) => (th.onclick = () => {
      const c = COLS.find((x) => x.key === th.dataset.s);
      const text = c.info === 'RATING_EXPLAIN' ? t('RATING_EXPLAIN', { k: PRIOR_LEGS, avg: fmt1(houseAvg), r: ROOKIE_LEGS, g: totalGames }) : esc(t(c.info));
      const m = modal(html`<h2>${esc(t(c.label))}</h2><p class="muted" style="font-size:17px;line-height:1.5">${text}</p>
        <div class="row" style="justify-content:flex-end;margin-top:20px"><button class="btn btn-ghost" data-a="ok">${t('OK')}</button><button class="btn btn-primary" data-a="sort">${t('Sort by this')}</button></div>`);
      m.el.addEventListener('click', (e) => {
        const a = e.target.closest('[data-a]')?.dataset.a;
        if (!a) return;
        m.close();
        if (a === 'sort') { sortKey = c.key; draw(); }
      });
    }));
    $$('[data-r]', view).forEach((b) => (b.onclick = () => { range = b.dataset.r; draw(); }));
    $$('tr[data-id]', view).forEach((tr) => (tr.onclick = () => { location.hash = `#/player/${tr.dataset.id}`; }));
  };
  draw();
}
