/* ---------------------------------------------------------------------
   The views. Plain HTML, set on the server - no build step, no
   scaffolding, nothing that will stop building in two years.

   Every view hangs on a language. Rather than pass it into each function
   one by one - and touch twenty call sites doing so - there is a
   factory: views(code) returns the same set of functions, wired to one
   language. The call in the router stays as it was.
   --------------------------------------------------------------------- */

import { placesOf } from './props.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { language, LANGUAGES } from './texts.mjs';
import { summary as summaryOf } from './learn.mjs';
import { STYLE } from './style.mjs';
import { actsOf } from './acts.mjs';
import { UPRIGHT_SCRIPT } from './upright.mjs';
import { substitutesOf, historyOf, isoDate, freeNames, freeDetail, freeChoices, isEnsemble, ensembleCount,
         VENUE_KINDS, onlyInformed } from './dates.mjs';
import { writeList } from './venue.mjs';

export const h = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* What this installation is, for the footer and the About page.

   The version stands in package.json and nowhere else. The contact
   address is the operator's, not ours: it comes from THEATER_KONTAKT,
   and without it the entry page says something neutral. */
const HERE = path.dirname(fileURLToPath(import.meta.url));
function readVersion() {
  try {
    const p = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'package.json'), 'utf8'));
    return String(p.version || '');
  } catch { return ''; }
}
/* Scripts and the stylesheet are cached for good; their address changes
   with their content. */
const hashV = (text) => crypto.createHash('md5').update(text).digest('hex').slice(0, 10);
const fileV = (name) => {
  try { return hashV(fs.readFileSync(new URL('./static/' + name, import.meta.url))); }
  catch { return '0'; }
};
export const STYLE_V = hashV(STYLE);
const HEFT_V = fileV('heft.js');
const KAL_V = fileV('kalender.js');

export const ABOUT = {
  version: readVersion(),
  repository: 'https://github.com/toprach/rehearsalcall',
  author: 'Johannes Behr-Kutsam',
  licence: 'MIT',
  contact: String(process.env.THEATER_KONTAKT || '').trim(),
};

/* ---------------------------------------------------------------------
   The factory. L is the language from texts.mjs; L.t() gives text,
   L.number()/L.percent()/L.date() the figures as that language writes
   them.
   --------------------------------------------------------------------- */
/* ctx: what the router knows about the visitor that the pages need -
   directorProject: the project the director's cookie opens, if any. */
export function views(code, pfad = '/theater', ctx = {}) {
  const L = language(code);
  const t = L.t;



const ICONS = {
  share: '<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  book: '<path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/>',
  note: '<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4M8 12h8M8 16h6"/>',
  play: '<path d="M8 3h9l3 3v13a2 2 0 0 1-2 2H8z"/><path d="M8 7H5v14h11"/><path d="M11 9h6M11 13h6M11 17h4"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  clapper: '<path d="M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 10l1.2-4.6 14.6 2L19 10M8.6 5.9l1.9 4.1M13.6 6.6l1.9 3.4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

function page({ title, body, nav = '', narrow = false, tabbar = '' }) {
  const name = t('app.name');
  /* One navigation for everybody who is signed in, on a desk as on a
     phone: the bar at the bottom. A member's pages bring theirs; the
     director's pages bring the links of the director's area (nav), which
     go above the content, and get the bar here. The head keeps the name
     and the share button. Pages for visitors have no bar - they keep
     language and light/dark in the head. */
  const directing = /class="subnav"/.test(nav);
  if (!tabbar && directing) tabbar = directorTabbar();
  const home = tabbar && !directing ? '/theater/mit' : directing ? '/theater/projekt' : '/theater';
  return `<!doctype html><html lang="${L.code}"${ctx.theme === 'dunkel' ? ' data-theme="dark"' : ''}${
    ctx.font && ctx.font !== 'normal' ? ` data-font="${h(ctx.font)}"` : ''}><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<link rel="manifest" href="${ctx.app ? `/theater/app/${h(ctx.app.token)}/manifest.webmanifest` : '/theater/manifest.webmanifest'}">
<meta name="theme-color" content="#b3272d">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${h(ctx.app ? ctx.app.short : t('pwa.short'))}">
<link rel="apple-touch-icon" href="${ctx.app ? `/theater/app/${h(ctx.app.token)}/icon-192.png` : '/theater/icon-192.png'}">
<title>${h(title === name ? name : title + ' \u2013 ' + name)}</title><link rel="stylesheet" href="/theater/stil.css?v=${STYLE_V}"><script>${UPRIGHT_SCRIPT}</script></head><body${tabbar ? ' class="hasbar"' : ''}>
<header class="head${tabbar ? ' member' : ''}"><div class="inner">
  <a class="brand" href="${home}">${h(name.toUpperCase())}</a>${tabbar ? '' : `${L.picker(pfad)}
  <form method="post" action="/theater/thema" class="themepick">
    <input type="hidden" name="back" value="${h(pfad)}">
    <input type="hidden" name="thema" value="${ctx.theme === 'dunkel' ? 'hell' : 'dunkel'}">
    <button class="quiet" type="submit" title="${h(t(ctx.theme === 'dunkel' ? 'nav.light' : 'nav.dark'))}"
            aria-label="${h(t(ctx.theme === 'dunkel' ? 'nav.light' : 'nav.dark'))}">${ctx.theme === 'dunkel' ? '\u2600' : '\u263d'}</button>
  </form>
  <a class="settings" href="/theater/einstellungen?z=${encodeURIComponent(pfad)}" title="${h(t('nav.settings'))}"
     aria-label="${h(t('nav.settings'))}">\u2699</a>`}
  ${ctx.share ? `<button type="button" class="share" data-url="${h(ctx.share)}" data-title="${h(t('book.title'))}"
     data-copied="${h(t('nav.copied'))}" title="${h(t('nav.share'))}" aria-label="${h(t('nav.share'))}">${icon('share')}</button>` : ''}
</div></header>
${ctx.share ? `<script>
(function () {
  var b = document.querySelector('.head button.share'); if (!b) return;
  b.addEventListener('click', function () {
    var url = b.dataset.url;
    if (navigator.share) { navigator.share({ title: b.dataset.title, url: url }).catch(function () {}); return; }
    var done = function () {
      var m = document.createElement('div'); m.className = 'toast'; m.textContent = b.dataset.copied;
      document.body.appendChild(m); setTimeout(function () { m.parentNode && m.parentNode.removeChild(m); }, 2200);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { window.prompt(b.dataset.title, url); });
    else window.prompt(b.dataset.title, url);
  });
})();
<\/script>` : ''}
<div class="frame${narrow ? ' narrow' : ''}${tabbar ? ' hastabs' : ''}">${tabbar ? installBanner() + remindCard() : ''}${ctx.demo
  ? `<div class="notice demo">${t('demo.banner', { when: h(L.date(ctx.demo.until,
      { weekday: 'short', hour: '2-digit', minute: '2-digit' })) })}</div>` : ''}${directing ? nav : ''}${body}</div>
${tabbar}
${tabbar ? `<div class="offnote" id="offnote" hidden data-text="${h(t('pwa.offline_copy', { when: '#' }))}" data-stand="${new Date().toISOString()}"></div>` : ''}
<script>
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/theater/sw.js').catch(function () {});
/* The bars of a page (the play's, the learning bar) sit right on the tab
   bar, whose height depends on the screen and on whether it names whom
   one works for - so it is measured, not guessed. */
(function () {
  var tb = document.querySelector('.tabbar'); if (!tb) return;
  var put = function () { document.documentElement.style.setProperty('--tabh', tb.offsetHeight + 'px'); };
  put(); window.addEventListener('resize', put);
  if (window.ResizeObserver) new ResizeObserver(put).observe(tb);
})();
/* A copy kept by the service worker says so when the network is gone;
   now and then a member page has the others fetched ahead, so they are
   there offline as well. */
(function () {
  var note = document.getElementById('offnote'); if (!note) return;
  var show = function () {
    if (navigator.onLine) { note.hidden = true; return; }
    var when = new Date(note.dataset.stand);
    note.textContent = note.dataset.text.replace('#', when.toLocaleString(document.documentElement.lang, { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }));
    note.hidden = false;
  };
  show(); window.addEventListener('online', show); window.addEventListener('offline', show);
  if (!navigator.onLine || !('serviceWorker' in navigator)) return;
  var last = 0; try { last = Number(localStorage.getItem('vorrat') || 0); } catch (e) {}
  if (Date.now() - last < 60 * 60 * 1000) return;
  navigator.serviceWorker.ready.then(function (reg) {
    if (!reg.active) return;
    var tabs = [].map.call(document.querySelectorAll('.tabbar a'), function (a) { return a.getAttribute('href'); });
    reg.active.postMessage({ warm: ['/theater/mit/zeiten', '/theater/mit/termine', '/theater/mit/heft'].concat(tabs),
      files: ['/theater/heft.js?v=${HEFT_V}', '/theater/kalender.js?v=${KAL_V}', '/theater/stil.css?v=${STYLE_V}', '/theater/vendor/ical.min.js'] });
    try { localStorage.setItem('vorrat', String(Date.now())); } catch (e) {}
  });
})();
// the installed app stays upright (the manifest says so too); where the lock is refused - Safari, a browser tab - upright.mjs turns the page back
try { if ((window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) && screen.orientation && screen.orientation.lock)
  screen.orientation.lock('portrait').catch(function () {}); } catch (e) {}
</script>
<footer class="foot"><div class="inner small muted">
  <a href="/theater/ueber">${h(name)}${ABOUT.version ? ' ' + h(ABOUT.version) : ''}</a>
  · <a href="${h(ABOUT.repository)}" rel="noopener">${t('about.source')}</a>
  · <a href="/theater/ueber">${t('about.title')}</a>
</div></footer>
</body></html>`;
}

/* ---------- About: what this is, which version, whose ---------- */

const aboutPage = () => page({
  title: t('about.title'), narrow: true,
  body: `
    <p class="eyebrow">${t('app.name')}</p>
    <h1>${t('about.title')}</h1>
    <p class="muted">${t('about.what')}</p>
    <table>
      <tr><th>${t('about.version')}</th><td>${h(ABOUT.version || '—')}</td></tr>
      <tr><th>${t('about.source_code')}</th><td><a href="${h(ABOUT.repository)}"
        rel="noopener">${h(ABOUT.repository.replace(/^https?:\/\//, ''))}</a></td></tr>
      <tr><th>${t('about.author')}</th><td>${h(ABOUT.author)}</td></tr>
      <tr><th>${t('about.licence')}</th><td>${t('about.licence_text', {
        licence: h(ABOUT.licence), url: h(ABOUT.repository + '/blob/main/LICENSE') })}</td></tr>
      ${ABOUT.contact ? `<tr><th>${t('about.contact')}</th><td><a href="mailto:${
        h(ABOUT.contact)}">${h(ABOUT.contact)}</a></td></tr>` : ''}
    </table>
    <p class="small muted">${t('about.format')}</p>
    <p><a class="btn quiet" href="/theater">${h(t('common.back'))}</a></p>` });

/* A notice.

   It arrives either already set (text) or as a key with values - then it
   is translated here. The places that produce notices sit deep in the
   application and know nothing of the visitor's language; they only pass
   on WHAT is to be said.                                            */
const notice = (m) => !m ? ''
  : `<div class="notice ${m.kind}">${
      m.key ? t(m.key, m.values) : h(m.text)}</div>`;

const durationText = (min) => {
  const st = Math.floor(min / 60), rest = Math.round(min % 60);
  return st ? t('common.hours', { h: st, m: String(rest).padStart(2, '0') })
            : t('common.minutes', { n: rest });
};



/* Why does no date come about? Without this the director searches in
   the fog - with it they know whether somebody is missing, whether the
   rehearsal is too long, or whether every evening is taken.          */
/* A form on one line.

   Nearly every action in the application is the same thing: a POST to a
   page, with "action" and a few hidden fields. That stood there five
   times nearly alike; now once.

   hidden   { name: value } - only values that are set are sent along
   confirm  a question before submitting; without it, it goes at once */
function actionForm(target, action, hidden, body, { confirm, cssClass, newWindow } = {}) {
  const fields = Object.entries(hidden || {})
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `<input type="hidden" name="${h(k)}" value="${h(v)}">`).join('');
  return `<form method="post" action="${h(target)}" class="inline${cssClass ? ' ' + cssClass : ''}"${
    newWindow ? ' target="_blank"' : ''}${
    confirm ? ` onsubmit="return confirm('${h(confirm).replace(/'/g, '&#39;')}')"` : ''}>
    <input type="hidden" name="action" value="${h(action)}">${fields}${body}</form>`;
}

/* Where is the rehearsal? The program sends nothing - whoever enters
   the place has to tell people as well. That is what it says beside
   the field. */
const placeField = (target, rehearsalId, place) =>
  actionForm(target, 'place', { rehearsal: rehearsalId },
    `<input type="text" name="place" value="${h(place || '')}"
            placeholder="${h(t('common.place_hint'))}">
     <button class="quiet mini" type="submit">${h(t('common.save'))}</button>`,
    { cssClass: 'placefield' });

/* Fixing a date happens in a dialog: the place is prefilled with the
   project's usual one and confirmed there, then the form posts the
   same "halten" the page always had. */
function fixDialog(target, pr, project, directors, place, label, cls = '') {
  const id = 'fix-' + String(pr.id).replace(/[^A-Za-z0-9_-]/g, '');
  const who = pr.group.map(b => `<span class="chip">${h(b)}</span>`).join('') +
    directors.filter(b => !pr.group.includes(b)).map(b =>
      `<span class="chip muted" title="${h(t('date.director'))}">${h(b)}</span>`).join('');
  return `<button type="button" class="${cls}" data-dialog="${id}">${h(label)}</button>
    <dialog id="${id}" class="fixbox">
      <form method="post" action="${h(target)}">
        <input type="hidden" name="action" value="halten">
        <input type="hidden" name="rehearsal" value="${h(pr.id)}">
        <input type="hidden" name="iso" value="${h(pr.proposal.iso)}">
        <input type="hidden" name="from" value="${h(pr.proposal.from)}">
        <input type="hidden" name="to" value="${h(pr.proposal.to)}">
        <p class="eyebrow">${t('fix.title', { id: h(pr.id) })}</p>
        <p><b>${t('fix.when', { weekday: h(L.weekday(pr.proposal.weekday)),
          date: h(L.date(pr.proposal.date, { day: '2-digit', month: '2-digit', year: 'numeric' })),
          from: h(pr.proposal.from), to: h(pr.proposal.to) })}</b></p>
        <p class="small">${t('fix.with')}: ${who}</p>
        <label for="${id}-place">${t('fix.place')}</label>
        <input type="text" id="${id}-place" name="place" value="${h(place || '')}" maxlength="120"
               placeholder="${h(t('common.place_hint'))}">
        <p class="small muted">${place ? t('fix.place_what') : t('fix.place_none')}</p>
        <p><button type="submit">${h(t('fix.go'))}</button>
           <button type="button" class="quiet" data-close="${id}">${h(t('fix.cancel'))}</button></p>
      </form>
    </dialog>`;
}
/* What has been: the dates a rehearsal already had, and how well it sat. */
const shortDay = iso => L.date(new Date(iso + 'T00:00:00Z'), { day: '2-digit', month: '2-digit' });
const historyLine = (history) => !history?.length ? '' :
  `<div class="small muted hist">${t('date.history')} ${history.map(v =>
    `<span class="chip muted">${h(shortDay(v.iso))}${v.sitzt != null ? ' \u00b7 ' + v.sitzt + '\u00a0%' : ''}</span>`).join('')}</div>`;
/* Whom the director reads for - welcome along, never waited for. */
const optionalLine = (optional, canThatEvening) => !optional?.length ? '' :
  `<div class="small muted">${t('date.reads_for')} ${optional.map(o =>
    `<span class="chip muted" title="${h(t('date.reads_n', { n: o.speeches }))}">${h(o.b)} (${o.speeches})</span>`).join('')}${
    canThatEvening?.length ? ` \u00b7 ${t('date.optional_can', { who: canThatEvening.map(h).join(', ') })}` : ''}</div>`;

/* The director and the assistant on a fixed date: change it, have the
   message again, call it off. */
/* Every scene of the plan, with the rehearsal it currently belongs to -
   for offering a scene to add (it always comes FROM somewhere) and for
   showing what a rehearsal already has. Scene numbers are unique over
   the whole plan (see revise.mjs, moveScene). */
function allScenes(project) {
  const out = [];
  for (const pr of project.plan?.proben || [])
    for (const sz of pr.szenen || []) out.push({ ...sz, probe_id: pr.id });
  return out.sort((a, b) => a.szene - b.szene);
}

/* The dialog itself: change when and where a rehearsal is, send the
   message again, call it off - and, in the same place, who is in it
   and which scenes it covers. Cast and scenes are the rehearsal's own
   (project.plan.proben), not the date's; changing them here is the
   same change as from the plan page, just reached from the date it
   produced. Self-contained (its own trigger is up to the caller: a
   button in a table row, or a tap on a calendar block), so it can be
   opened from wherever a fixed date is shown. */
function dateDialog(target, pr, e, project) {
  const id = 'chg-' + String(pr.id).replace(/[^A-Za-z0-9_-]/g, '');
  const all = (project.personen || []).map(x => x.b);
  const absent = all.filter(x => !pr.group.includes(x));
  const scenes = allScenes(project);
  const mineScenes = scenes.filter(s => s.probe_id === pr.id);
  const elsewhere = scenes.filter(s => s.probe_id !== pr.id);
  const act = (action, body) => actionForm(target, action, { rehearsal: pr.id }, body);
  const sceneLabel = (s) => t('date.scene_n', { n: s.szene }) + (s.anfang ? ' – ' + s.anfang : '');
  return `<dialog id="${id}" class="fixbox">
      <form method="post" action="${h(target)}">
        <input type="hidden" name="action" value="aendern">
        <input type="hidden" name="rehearsal" value="${h(pr.id)}">
        <p class="eyebrow">${t('date.change_title', { id: h(pr.id) })}</p>
        <label for="${id}-iso">${t('date.day')}</label>
        <input type="date" id="${id}-iso" name="iso" value="${h(e.iso || '')}" required>
        <div class="row">
          <div><label for="${id}-from">${t('my.from')}</label>
            <input type="time" id="${id}-from" name="from" step="300" value="${h(e.von || '')}" required></div>
          <div><label for="${id}-to">${t('my.to')}</label>
            <input type="time" id="${id}-to" name="to" step="300" value="${h(e.bis || '')}" required></div>
        </div>
        <label for="${id}-place">${t('fix.place')}</label>
        <input type="text" id="${id}-place" name="place" value="${h(e.ort || '')}" maxlength="120"
               placeholder="${h(t('common.place_hint'))}">
        <p><button type="submit">${h(t('date.change_go'))}</button>
           <button type="button" class="quiet" data-close="${id}">${h(t('fix.cancel'))}</button></p>
      </form>
      <p class="datetools">
        ${actionForm(target, 'nachricht', { rehearsal: pr.id },
          `<button class="quiet mini" type="submit">${h(t('date.whatsapp'))}</button>`, { newWindow: true })}
        ${actionForm(target, 'loesen', { rehearsal: pr.id },
          `<button class="quiet mini" type="submit" data-confirm="${h(t('date.cancel_confirm', { id: pr.id }))}">${h(t('date.cancel'))}</button>`)}
      </p>

      <p class="small"><b>${t('date.cast_title')}</b></p>
      <p>${pr.group.map(x => `<span class="chip">${h(x)}</span>`).join('') || `<span class="small muted">${t('mdate.alone')}</span>`}</p>
      <p class="datetools">
        ${absent.length ? act('dazu', `<select name="person"><option value="">${h(t('plan.add'))}</option>
          ${absent.map(x => `<option value="${h(x)}">${h(x)}</option>`).join('')}</select>
          <button class="quiet mini" type="submit">+</button>`) : ''}
        ${pr.group.length > 1 ? act('weg', `<select name="person"><option value="">${h(t('plan.remove'))}</option>
          ${pr.group.map(x => `<option value="${h(x)}">${h(x)}</option>`).join('')}</select>
          <button class="quiet mini" type="submit">−</button>`) : ''}
      </p>

      <p class="small"><b>${t('date.scene_title')}</b></p>
      <p>${mineScenes.map(s => `<span class="chip" title="${h(s.anfang || '')}">${h(t('date.scene_n', { n: s.szene }))}</span>`).join('')
        || `<span class="small muted">${t('date.scene_none')}</span>`}</p>
      <p class="datetools">
        ${elsewhere.length ? act('szene-dazu', `<select name="szene"><option value="">${h(t('date.scene_add'))}</option>
          ${elsewhere.map(s => `<option value="${s.szene}" title="${h(s.anfang || '')}">${h(sceneLabel(s))} (${h(s.probe_id)})</option>`).join('')}</select>
          <button class="quiet mini" type="submit">+</button>`) : ''}
        ${mineScenes.length > 1 ? act('szene-weg', `<select name="szene"><option value="">${h(t('date.scene_remove'))}</option>
          ${mineScenes.map(s => `<option value="${s.szene}" title="${h(s.anfang || '')}">${h(sceneLabel(s))}</option>`).join('')}</select>
          <button class="quiet mini" type="submit">−</button>`) : ''}
      </p>
    </dialog>`;
}

/* The same for a free rehearsal (frei: true): no plan behind it, so no
   cast or scene tools - instead who comes when, the same rows the day
   panel offered (everybody, at any time of day, what a person gave for
   the day chosen at first), then place, message, cancel. */
// any time of day can be chosen for a person; their own window is only the first choice
const DAY_FROM = 6 * 60, DAY_TO = 23 * 60 + 45;
function freeDialog(target, e, project) {
  const id = 'chg-' + String(e.probe_id).replace(/[^A-Za-z0-9_-]/g, '');
  const title = freeTitle(project, e);
  const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const opts = (from, to, sel) => {
    let o = '';
    for (let m = from; m <= to; m += 15) o += `<option${clock(m) === sel ? ' selected' : ''}>${clock(m)}</option>`;
    // a present time off the quarter-hour grid stays choosable as it is
    if (sel && !o.includes('>' + sel + '<')) o = `<option selected>${h(sel)}</option>` + o;
    return o;
  };
  const rows = freeChoices(project, e).map(c => `<div class="frei-zeile${c.in ? ' an' : ''}">
      <label><input type="checkbox" name="mit_${h(c.b)}" value="1"${c.in ? ' checked' : ''}> ${h(c.name)}${c.ohne
        ? ` <span class="small muted">(${t(c.nein ? 'my.bars_no' : 'free.said_nothing')})</span>` : ''}</label>
      <span class="frei-zeit"><select name="von_${h(c.b)}" aria-label="${h(t('my.from'))}">${opts(DAY_FROM, DAY_TO - 15, c.von)}</select>
        <span>–</span>
        <select name="bis_${h(c.b)}" aria-label="${h(t('my.to'))}">${opts(DAY_FROM + 15, DAY_TO, c.bis)}</select></span></div>`).join('');
  // an ensemble rehearsal is changed in the day panel: everybody answers for themselves
  const people = isEnsemble(e) ? '' : `<form method="post" action="${h(target)}" class="frei-form">
        <input type="hidden" name="action" value="frei-aendern">
        <input type="hidden" name="rehearsal" value="${h(e.probe_id)}">
        <label>${t('free.people_title')}</label>
        ${rows}
        <p class="small muted" style="margin:.3rem 0">${t('free.change_hint')}</p>
        <button type="submit" class="mini">${h(t('free.save'))}</button>
      </form>`;
  const count = isEnsemble(e) ? ensembleCount(project, e) : null;
  return `<dialog id="${id}" class="fixbox">
      <p class="eyebrow">${h(title)}</p>
      <p class="small">${t('date.clock', { from: h(e.von), to: h(e.bis) })}<br>${count
        ? t('ens.count', { ja: count.ja.length, nein: count.nein.length, offen: count.offen.length })
        : h(freeDetail(project, e))}</p>
      ${people}
      <label>${t('fix.place')}</label>
      ${placeField(target, e.probe_id, e.ort)}
      <div class="datetools" style="display:flex; gap:.4rem; flex-wrap:wrap; align-items:center; margin:.8rem 0">
        ${actionForm(target, 'nachricht', { rehearsal: e.probe_id },
          `<button class="quiet mini" type="submit">${h(t('date.whatsapp'))}</button>`, { newWindow: true })}
        ${actionForm(target, 'loesen', { rehearsal: e.probe_id },
          `<button class="quiet mini" type="submit" data-confirm="${h(t('date.cancel_confirm', { id: title }))}">${h(t('date.cancel'))}</button>`)}
        <button type="button" class="quiet mini" data-close="${id}">${h(t('fix.cancel'))}</button>
      </div>
    </dialog>`;
}
const freeTitle = (project, x) => isEnsemble(x) ? t('ens.title') : t('free.title', { who: freeNames(project, x) });
// the name alone, for notices: "Anna+Ben" or "Ensemble-Probe"
const freeLabel = (project, x) => isEnsemble(x) ? t('ens.title') : freeNames(project, x);
const upcomingFree = (project) => (project.termine || [])
  .filter(x => x.frei && x.bestaetigt && x.iso && x.iso >= isoDate(new Date()))
  .sort((a, b) => (a.iso + a.von).localeCompare(b.iso + b.von));

/* The table row's own way in: three quick buttons, plus the dialog
   above them. */
function directorTools(target, pr, e, project) {
  const id = 'chg-' + String(pr.id).replace(/[^A-Za-z0-9_-]/g, '');
  return `<div class="datetools">
    <button type="button" class="quiet mini" data-dialog="${id}">${h(t('date.change'))}</button>
    ${actionForm(target, 'nachricht', { rehearsal: pr.id },
      `<button class="quiet mini" type="submit">${h(t('date.whatsapp'))}</button>`, { newWindow: true })}
    ${actionForm(target, 'loesen', { rehearsal: pr.id },
      `<button class="quiet mini" type="submit" data-confirm="${h(t('date.cancel_confirm', { id: pr.id }))}">${h(t('date.cancel'))}</button>`)}
    ${dateDialog(target, pr, e, project)}</div>`;
}

/* The fixed rehearsals of "Meine Proben"/"Alle Proben" as a calendar
   instead of a table: an event spans the rows its time covers, in a
   plain table - the browser lines up hours and events by itself, no
   pixel math to get wrong. Clicking an event opens the same dialog the
   table's own "aendern" button does (datesScript()'s data-dialog
   handles that already); this function only has to place
   data-dialog="chg-<id>" on the right button.

   A day without a rehearsal is not a column - a week is mostly empty,
   and seven columns of nothing say less than three that hold
   something. Two page sizes exist side by side in the markup and CSS
   picks one by width (day: the day-panel's own breakpoint): seven
   columns, a calendar week each, on a desk; three consecutive days
   that HAVE something, wherever the gaps between them fall, on a
   phone. Each page keeps only the hours its own days need - a page
   that starts at 19:00 does not carry the empty afternoon along
   because some other, unrelated evening runs earlier. */
function weekCalendar(events, todayIso, clickable) {
  if (!events.length) return '';
  const STEP = 15; // minutes per row - fine enough that ordinary
  // rehearsal times land exactly on a line; a time that does not is
  // never dropped either (see the placement fallback in page() below),
  // only shown starting a few minutes later than it really does.
  const mins = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const mondayOf = (iso) => {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d;
  };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  /* Every rehearsal that day, not just one - a day can hold several,
     one after another, and a plain "day -> event" map would silently
     drop all but the last written. */
  const byDay = new Map(); // iso -> event[], earliest first
  for (const e of events) {
    if (!byDay.has(e.iso)) byDay.set(e.iso, []);
    byDay.get(e.iso).push(e);
  }
  for (const list of byDay.values()) list.sort((a, b) => mins(a.from) - mins(b.from));
  const activeDays = [...byDay.keys()].sort();

  const anchor = activeDays.find(d => d >= todayIso) || activeDays[activeDays.length - 1];

  /* The hours a page needs: only what its own days hold, padded by
     half an hour and rounded to the row size. */
  const hoursFor = (days) => {
    let lo = Infinity, hi = -Infinity;
    days.forEach(iso => (byDay.get(iso) || []).forEach(e => {
      lo = Math.min(lo, mins(e.from)); hi = Math.max(hi, mins(e.to));
    }));
    if (lo === Infinity) return { lo: 17 * 60, hi: 22 * 60 };
    return { lo: Math.max(0, Math.floor((lo - 30) / STEP) * STEP),
             hi: Math.min(24 * 60, Math.ceil((hi + 30) / STEP) * STEP) };
  };

  const dayHead = (iso) => {
    const d = new Date(iso + 'T00:00:00');
    return `<th>${h(L.weekday(d.getDay(), 'short'))} ${h(L.date(d, { day: '2-digit', month: '2-digit' }))}</th>`;
  };
  const eventCell = (ev, span) => {
    const dlgId = 'chg-' + String(ev.id).replace(/[^A-Za-z0-9_-]/g, '');
    const inner = `<b>${h(ev.title)}</b><span class="small">${h(ev.from)}–${h(ev.to)}${
        ev.place ? ' · ' + h(ev.place) : ''}</span>`;
    const title = `${h(ev.title)}${ev.place ? ' · ' + h(ev.place) : ''}`;
    return `<td rowspan="${span}" class="ev">${clickable
      ? `<button type="button" class="evbtn" data-dialog="${h(dlgId)}" title="${title}">${inner}</button>`
      : `<div class="evbtn plain" title="${title}">${inner}</div>`}</td>`;
  };

  /* One page: the days given, whichever hours those days need. Several
     events on the same day just stack as separate rowspans in the same
     column, one after another - each still has its own start time, so
     it gets its own cell in the row where it begins. */
  const page = (days, i, cls) => {
    const { lo, hi } = hoursFor(days);
    const rows = []; for (let m = lo; m < hi; m += STEP) rows.push(m);
    const covered = new Array(days.length).fill(0);
    const placed = days.map(() => new Set()); // indices into that day's list already drawn
    const body = rows.map((rowM) => {
      const cells = days.map((iso, col) => {
        if (covered[col] > 0) { covered[col]--; return ''; }
        const list = byDay.get(iso) || [];
        /* The earliest event of this day not yet drawn whose start has
           come. Ordinarily that is exactly this row - a time that does
           not fall on a grid line (nothing requires rehearsals to run
           in round quarter-hours) starts at the row just before it
           instead of being skipped over and lost, and two rehearsals
           back to back never fight over the same row: whichever is
           still running keeps covered[col] up, so the next one simply
           waits for the row after. */
        const idx = list.findIndex((e, k) => !placed[col].has(k) && Math.floor(mins(e.from) / STEP) * STEP <= rowM);
        if (idx >= 0) {
          placed[col].add(idx);
          const ev = list[idx];
          const span = Math.max(1, Math.ceil((mins(ev.to) - rowM) / STEP));
          covered[col] = span - 1;
          return eventCell(ev, span);
        }
        return '<td></td>';
      }).join('');
      return `<tr><th class="hr">${rowM % 60 === 0 ? clock(rowM) : ''}</th>${cells}</tr>`;
    }).join('');
    return `<div class="week ${cls}" data-nr="${i}"${i === 0 ? '' : ' hidden'}>
      <table class="weekcal">
        <tr><th></th>${days.map(dayHead).join('')}</tr>
        ${body}
      </table></div>`;
  };

  /* Desk: one page per calendar week that has something in it - weeks
     with nothing are never a page at all, so paging never lands on an
     empty one. */
  const byWeek = new Map(); // mondayIso -> iso[]
  for (const iso of activeDays) {
    const wk = isoDate(mondayOf(iso));
    if (!byWeek.has(wk)) byWeek.set(wk, []);
    byWeek.get(wk).push(iso);
  }
  const weekKeys = [...byWeek.keys()].sort();
  const deskPages = weekKeys.map(wk => byWeek.get(wk));
  const deskNames = weekKeys.map(wk => {
    const mon = new Date(wk + 'T00:00:00');
    return t('date.week_of', { from: L.date(mon, { day: '2-digit', month: '2-digit' }),
                                to: L.date(addDays(mon, 6), { day: '2-digit', month: '2-digit', year: 'numeric' }) });
  });
  let deskStart = weekKeys.findIndex(wk => byWeek.get(wk).includes(anchor));
  if (deskStart < 0) deskStart = 0;

  /* Phone: three days at a time, wherever they fall - a narrow screen
     cannot read seven columns, and after hiding the empty ones "the
     next calendar week" would often mean one or two lonely columns
     anyway. */
  const phonePages = [];
  for (let i = 0; i < activeDays.length; i += 3) phonePages.push(activeDays.slice(i, i + 3));
  const dayLabel = (iso) => { const d = new Date(iso + 'T00:00:00');
    return h(L.weekday(d.getDay(), 'short')) + ' ' + h(L.date(d, { day: '2-digit', month: '2-digit' })); };
  const phoneNames = phonePages.map(days => days.length > 1
    ? dayLabel(days[0]) + ' – ' + dayLabel(days[days.length - 1]) : dayLabel(days[0]));
  let phoneStart = phonePages.findIndex(days => days.includes(anchor));
  if (phoneStart < 0) phoneStart = 0;

  const nav = (idBase) => `<div class="calhead">
      <button type="button" id="${idBase}zurueck" class="quiet mini">&lsaquo;</button>
      <b id="${idBase}name"></b>
      <button type="button" id="${idBase}vor" class="quiet mini">&rsaquo;</button>
    </div>`;
  /* Two independent pagers, one per page size - only one is ever visible
     (CSS decides by width), but both keep their own state so switching
     between them (rotating a tablet, say) does not lose the other's
     place. */
  const pager = (idBase, pageClass, names, start) => `
    <script>
    (function () {
      var pages = [].slice.call(document.querySelectorAll('.${pageClass}'));
      if (!pages.length) return;
      var names = ${JSON.stringify(names)};
      var current = ${start};
      function zeige(i) {
        current = Math.max(0, Math.min(pages.length - 1, i));
        pages.forEach(function (w, k) { w.hidden = k !== current; });
        document.getElementById('${idBase}name').textContent = names[current];
        document.getElementById('${idBase}zurueck').disabled = current === 0;
        document.getElementById('${idBase}vor').disabled = current === pages.length - 1;
      }
      document.getElementById('${idBase}zurueck').onclick = function () { zeige(current - 1); };
      document.getElementById('${idBase}vor').onclick = function () { zeige(current + 1); };
      zeige(current);
    })();
    </script>`;

  return `<div class="weekcal-wrap">
    <div class="weekcal-page desk-page">
      ${nav('wk')}
      ${deskPages.map((days, i) => page(days, i, 'desk')).join('')}
    </div>
    <div class="weekcal-page phone-page">
      ${nav('ph')}
      ${phonePages.map((days, i) => page(days, i, 'phone')).join('')}
    </div>
    </div>
    ${pager('wk', 'desk', deskNames, deskStart)}
    ${pager('ph', 'phone', phoneNames, phoneStart)}`;
}

/* The rehearsals that have taken place, newest first: the director or
   the assistant notes afterwards how well each one sat. */
function historySection(target, project) {
  const list = [...(project.verlauf || [])].sort((a, b) => b.iso.localeCompare(a.iso));
  if (!list.length) return '';
  const rows = list.map(v => {
    const d = new Date(v.iso + 'T00:00:00Z');
    return `<tr>
      <td>${h(L.weekday(d.getUTCDay(), 'short'))} ${h(L.date(d, { day: '2-digit', month: '2-digit', year: 'numeric' }))}
        <div class="small muted">${h(v.von || '')}${v.bis ? '\u2013' + h(v.bis) : ''}${v.ort ? ' \u00b7 ' + h(v.ort) : ''}</div></td>
      <td><b>${h(v.frei ? freeTitle(project, v) : v.probe_id)}</b> ${v.frei
          ? `<div class="small muted">${h(freeDetail(project, v))}</div>`
          : (v.gruppe || []).map(b => `<span class="chip">${h(b)}</span>`).join('')}</td>
      <td>${actionForm(target, 'sitzt', { rehearsal: v.probe_id, iso: v.iso },
        `<input type="number" name="sitzt" min="0" max="100" step="5" value="${v.sitzt ?? ''}" style="width:4.5rem"
                aria-label="${h(t('hist.sits'))}"> %
         <input type="text" name="notiz" value="${h(v.notiz || '')}" maxlength="200" placeholder="${h(t('hist.note'))}" style="width:12rem">
         <button class="quiet mini" type="submit">${h(t('common.save'))}</button>`)}</td>
      <td>${actionForm(target, 'verlauf-loeschen', { rehearsal: v.probe_id, iso: v.iso },
        `<button class="quiet mini" type="submit" data-confirm="${h(t('hist.remove_confirm'))}">${h(t('hist.remove'))}</button>`)}</td>
    </tr>`;
  }).join('');
  /* Folded away: what has been is rarely what one came for, and on a
     phone it would push the coming dates off the screen. */
  return `<details class="box archiv" id="verlauf">
    <summary><b>${t('hist.archive')}</b> <span class="small muted">${t('hist.archive_n', { n: list.length })}</span></summary>
    <p class="small muted">${t('hist.what')}</p>
    <table class="histtable"><tr><th>${t('date.col_date')}</th><th>${t('date.col_rehearsal')}</th>
      <th>${t('hist.sits')}</th><th></th></tr>${rows}</table>
    </details>`;
}

/* The message about a fixed rehearsal, as plain text for a chat:
   what, when, where, who, and the link to the rehearsal. */
function rehearsalMessage(project, entry, link) {
  const pr = (project.plan?.proben || []).find(x => x.id === entry.probe_id);
  const group = entry.gruppe || pr?.gruppe || [];
  const directors = (project.personen || []).filter(x => x.regie && !group.includes(x.b)).map(x => x.b);
  const nameOf = b => { const x = (project.personen || []).find(y => y.b === b); return x?.name || b; };
  const d = new Date(entry.iso + 'T00:00:00Z');
  if (entry.frei) return [
    freeTitle(project, entry) + ' – ' + project.titel,
    t('fix.when', { weekday: L.weekday(d.getUTCDay()), date: L.date(d, { day: '2-digit', month: '2-digit', year: 'numeric' }),
                    from: entry.von, to: entry.bis }),
    entry.ort ? t('share.line_place', { place: entry.ort }) : t('share.line_place_open'),
    isEnsemble(entry) ? t('ens.message_ask') : freeDetail(project, entry, '\n'),
    ...(entry.inhalt ? [t('free.what_line', { text: entry.inhalt })] : []),
    ...(directors.length ? [t('date.director') + ': ' + directors.map(nameOf).join(', ')] : []),
    t('share.line_link', { link }),
  ].join('\n');
  const who = group.map(nameOf).join(', ') +
    (directors.length ? (group.length ? ' \u00b7 ' : '') + t('date.director') + ': ' + directors.map(nameOf).join(', ') : '');
  return [
    t('share.line_head', { id: entry.probe_id, title: project.titel }),
    t('fix.when', { weekday: L.weekday(d.getUTCDay()), date: L.date(d, { day: '2-digit', month: '2-digit', year: 'numeric' }),
                    from: entry.von, to: entry.bis }),
    entry.ort ? t('share.line_place', { place: entry.ort }) : t('share.line_place_open'),
    t('share.line_with', { who }),
    ...(pr && substitutesOf(project.skript, pr).length
      ? [t('share.line_optional', { who: substitutesOf(project.skript, pr).map(o => nameOf(o.b)).join(', ') })] : []),
    t('share.line_link', { link }),
  ].join('\n');
}
const shareBox = (share) => !share ? '' : `<div class="box share" id="sharebox">
    <b>${t('share.title')}</b>
    <p class="small muted">${t('share.what')}</p>
    <pre class="sharetext" id="sharetext">${h(share.text)}</pre>
    <p><a class="btn" href="https://wa.me/?text=${encodeURIComponent(share.text)}" target="_blank" rel="noopener">${h(t('share.whatsapp'))}</a>
       <button type="button" class="quiet" id="sharebtn" hidden>${h(t('share.share'))}</button>
       <button type="button" class="quiet" id="sharecopy">${h(t('share.copy'))}</button>
       <span class="small muted" id="sharenote"></span></p>
  </div>`;
/* Opens the dialogs and drives the share box. Once per dates page. */
const datesScript = () => `<script>
(function () {
  document.addEventListener('click', function (e) {
    var q = e.target.closest('[data-confirm]');
    if (q && !confirm(q.dataset.confirm)) { e.preventDefault(); return; }
    var b = e.target.closest('[data-dialog]');
    if (b) { var d = document.getElementById(b.dataset.dialog); if (!d) return;
      if (d.showModal) d.showModal(); else d.setAttribute('open', '');
      var f = d.querySelector('input[name=place]'); if (f) { f.focus(); f.select(); } return; }
    var c = e.target.closest('[data-close]');
    if (c) { var x = document.getElementById(c.dataset.close); if (x) { if (x.close) x.close(); else x.removeAttribute('open'); } }
  });
  // a free rehearsal's rows: touching a time means that person is meant
  document.addEventListener('change', function (e) {
    var z = e.target.closest('.frei-form .frei-zeile'); if (!z) return;
    var box = z.querySelector('input[type=checkbox]');
    if (e.target.tagName === 'SELECT') box.checked = true;
    z.classList.toggle('an', box.checked);
  });
  var pre = document.getElementById('sharetext'); if (!pre) return;
  var text = pre.textContent, sb = document.getElementById('sharebtn'), cp = document.getElementById('sharecopy'), note = document.getElementById('sharenote');
  if (navigator.share) { sb.hidden = false; sb.addEventListener('click', function () { navigator.share({ text: text }).catch(function () {}); }); }
  cp.addEventListener('click', function () {
    var done = function () { note.textContent = ${JSON.stringify(t('share.copied'))}; };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () {});
    else { var r = document.createRange(); r.selectNodeContents(pre); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done(); } catch (x) {} }
  });
})();
</script>`;

function whyNot(pr) {
  if (pr.withoutEntry?.length)
    return t('why.waiting', { folks: pr.withoutEntry.map(h).join(', ') });
  if (!pr.possible?.length && pr.tooShort)
    return t('why.too_long', { needs: durationText(pr.needs),
                                window: durationText(pr.longestWindow) });
  if (!pr.possible?.length && pr.oftenUnavailable?.length)
    return t('why.no_evening',
             { folks: pr.oftenUnavailable.map(([b]) => h(b)).join(', ') });
  if (pr.possible?.length)
    return t('why.taken', { n: pr.possible.length });
  return t('why.nothing');
}

/* A link to look at and to copy. Without clipboard permission in the
   browser the text stays selectable - the button is then only a
   convenience. */
let copyCounter = 0;
const copyLink = (url) => {
  const nr = ++copyCounter;
  return `<span class="copyable">
  <code id="lnk${nr}">${h(url)}</code>
  <button type="button" class="quiet mini copybtn" data-target="lnk${nr}"
          data-link="${h(url)}">${h(t('common.copy'))}</button></span>
<script>
(function () {
  var k = document.querySelector('.copybtn[data-target="lnk${nr}"]');
  if (!k) return;
  k.addEventListener('click', function () {
    var text = k.dataset.link, fertig = function () {
      k.textContent = ${JSON.stringify(t('common.copied'))};
      setTimeout(function () { k.textContent = ${JSON.stringify(t('common.copy'))}; }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(fertig, waehle);
    else waehle();
    function waehle() {
      // Zwischenablage verweigert - dann wenigstens markieren
      var el = document.getElementById(k.dataset.target), b = document.createRange();
      b.selectNodeContents(el);
      var a = window.getSelection(); a.removeAllRanges(); a.addRange(b);
      k.textContent = ${JSON.stringify(t('common.selected'))};
      setTimeout(function () { k.textContent = ${JSON.stringify(t('common.copy'))}; }, 2500);
    }
  });
})();
<\/script>`;
};

/* ---------- Einstieg ---------- */

const entryPage = (m, demos = []) => page({
  title: t('app.name'), narrow: true,
  body: `
    <p class="eyebrow">${t('app.for')}</p>
    <h1>${t('app.name')}</h1>
    <p class="muted">${t('entry.what')}</p>
    ${notice(m)}
    <div class="box">
      <form method="post" action="/theater/zugang">
        <label for="code">${t('entry.code')}</label>
        <input type="text" id="code" name="code" autocomplete="off"
               placeholder="${h(t('entry.code_hint'))}" required autofocus>
        <button type="submit">${t('entry.continue')}</button>
      </form>
    </div>
    <div class="box important">
      <p><b>${t('entry.no_access')}</b></p>
      <p class="small muted">${ABOUT.contact
        ? t('entry.request', { mail: h(ABOUT.contact),
                               subject: encodeURIComponent(t('entry.request_subject')) })
        : t('entry.request_none')}</p>
      <p class="small muted" style="margin:0">${t('entry.by_hand')}</p>
    </div>
    ${demos.length ? `<h2>${t('entry.demo_title')}</h2>
    <p class="small muted">${t('entry.demo_what')}</p>
    <div class="box demos">${demos.map(d => `<p>
      <b>${h(d.title)}</b><br>
      <a class="btn quiet mini" href="/theater/demo/${h(d.key)}">${t('entry.demo_director')}</a>
      <a class="btn quiet mini" href="/theater/demo/${h(d.key)}/ensemble">${t('entry.demo_member')}</a></p>`).join('')}
    </div>` : ''}
    <p class="small muted">${t('entry.more')}</p>
    <p class="small muted">${t('entry.open_source')}</p>`
});

/* ---------- Regie ---------- */

/* The director's navigation. At the end a list of the company: pick a
   name and you are in that person's calendar - the director enters
   times for people who phone them, and their own. */
/* The director's links in four groups: the project, the road from the
   script to the plan, what runs during rehearsals, the output. The
   page being shown is marked. */
/* A new script in one step: pick the file, and it is uploaded and read
   at once - the same post as the script page's "upload and read", with
   the style found out by itself. */
const scriptUpload = () => `<form method="post" action="/theater/skript" enctype="multipart/form-data" class="navupload">
    <input type="hidden" name="style" value="auto">
    <label class="btn quiet mini">${h(t('nav.script_upload'))}<input type="file" name="file"
      accept=".docx,.md,.markdown,.txt" hidden
      onchange="if (this.files.length) { this.parentNode.classList.add('busy'); this.parentNode.firstChild.textContent = ${h(JSON.stringify(t('nav.script_uploading')))}; this.form.submit(); }"></label>
  </form>`;
/* With an address set by the admin the script is fetched, not uploaded:
   the same place in the bar fetches it anew. */
const scriptRefresh = () => actionForm('/theater/skript', 'aktualisieren', {},
  `<button type="submit" class="quiet mini" onclick="this.classList.add('busy'); this.textContent = ${
    h(JSON.stringify(t('nav.script_refreshing')))}">${h(t('nav.script_refresh'))}</button>`, { cssClass: 'navupload' });

/* What the last fetch from the address did, in one line. */
const sourceState = (q) => !q?.abgerufen ? t('src.never')
  : t('src.last', { when: h(L.date(q.abgerufen, { dateStyle: 'medium', timeStyle: 'short' })) }) +
    (q.meldung ? ' ' + (q.meldung.key ? t(q.meldung.key, q.meldung.values) : h(q.meldung.text || '')) : '');

const navDirector = (p) => {
  const a = (href, key) => `<a href="${href}"${pfad === href || pfad.startsWith(href + '/') ? ' class="on"' : ''}>${t(key)}</a>`;
  const grp = (...links) => `<span class="grp">${links.join('')}</span>`;
  return `<nav class="subnav" aria-label="${h(t('navm.tab_direct'))}">
  ${grp(a('/theater/projekt', 'nav.overview'), a('/theater/leute', 'nav.company'))}
  ${grp(a('/theater/skript', 'nav.script'), p?.demo ? '' : p?.skript_quelle?.url ? scriptRefresh() : scriptUpload(), a('/theater/besetzung', 'nav.casting'))}
  ${grp(...(ctx.member ? [a('/theater/mit/zeiten', 'nav.dates')] : []), a('/theater/kommentare', 'nav.comments'), a('/theater/requisiten', 'nav.props'))}
  ${grp(a('/theater/drucken', 'nav.print'), a('/theater/hoerbuch', 'nav.audiobook'))}
  ${(p?.personen || []).length ? `<form method="post" action="/theater/als" class="whopick">
    <select name="person" onchange="this.form.submit()" autocomplete="off" aria-label="${h(t('nav.calendar_for'))}">
      <option value="">${h(t('nav.calendar_for'))}</option>
      ${[...p.personen].sort((a, b) => (a.name || a.b).localeCompare(b.name || b.b, L.locale))
        .map(x => `<option value="${h(x.id)}">${h(x.name || x.b)}</option>`).join('')}
    </select></form>` : ''}</nav>`;
};

function printPage(p, m) {
  const d = p.drehbuch;
  if (!d) return page({ title: t('print.print'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('print.output')}</p><h1>${t('print.title')}</h1>
    <div class="notice error">${t('print.no_script')}</div>` });

  const base = p.drucklink || '';
  const folks = (p.personen || []).filter(x => x.b);
  /* Open in the browser (the print link, valid for the company too), or
     take it away as a file. */
  const auf = (weg, datei) => `<p><a class="btn" href="${h(base)}${weg}"
    rel="noopener">${h(t('print.open'))}</a>
    <a class="btn quiet" href="/theater/datei/${datei}">${h(t('print.download_file'))}</a></p>`;

  return page({ title: t('print.print'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('print.output')}</p><h1>${t('print.title')}</h1>
    ${notice(m)}
    <p class="muted">${t('print.what')}</p>
    <div class="box important">
      <p class="small" style="margin:0">${t('print.addresses')}</p>
    </div>

    <h2>${t('print.full')}</h2>
    <p class="small muted">${t('print.full_what')}</p>
    ${copyLink(base + '/gesamt')}${auf('/gesamt', 'gesamt')}

    <h2>${t('print.booklets')}</h2>
    <p class="small muted">${t('print.booklets_what')}</p>
    ${folks.length ? `<table><tr><th>${t('print.col_person')}</th>
        <th>${t('print.col_address')}</th><th></th></tr>
      ${folks.map(x => `<tr>
        <td><span class="chip">${h(x.b)}</span> ${h(x.name || '')}</td>
        <td class="small"><code>${h(base)}/rolle/${h(encodeURIComponent(x.b))}</code></td>
        <td><a class="btn quiet mini"
               href="${h(base)}/rolle/${h(encodeURIComponent(x.b))}">${
               h(t('print.open_small'))}</a></td>
      </tr>`).join('')}</table>
      <p class="small muted">${t('print.context')}</p>` : ''}

    <h2>${t('print.original')}</h2>
    <p class="small muted">${t('print.original_what')}</p>
    ${d.original
      ? `<p><code>${h(d.original.name)}</code> \u00b7 ${
         L.number(Math.round(d.original.bytes / 1024))} KB
         <a class="btn quiet mini" href="${h(base)}/original">${
         h(t('print.download'))}</a></p>`
      : `<p class="small muted">${t('print.original_none')}</p>`}

    <p class="small muted" style="margin-top:2.5rem">${t('print.takes_time')}</p>` });
}

function docsPage(project, base, opt = {}) {
  const folks = (project.personen || []).filter(x => x.b);
  const hasPlan = !!project.plan?.proben?.length;
  return page({ title: t('docs.title'), narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('docs.title')}</h1>
    <p class="muted">${t('docs.what')}</p>
    <div class="box">
      <p><a href="${h(base)}/gesamt">${t('docs.full')}</a></p>
      ${hasPlan ? `<p><a href="${h(base)}/probenplan">${t('docs.plan')}</a></p>` : ''}
      ${project.drehbuch?.original && opt.original !== false
        ? `<p><a href="${h(base)}/original">${t('docs.original',
            { name: h(project.drehbuch.original.name) })}</a></p>` : ''}
    </div>
    ${folks.length ? `<h2>${t('docs.booklets')}</h2><div class="box">
      ${folks.map(x => `<p style="margin:.3rem 0">
        <a href="${h(base)}/rolle/${h(encodeURIComponent(x.b))}">
        <span class="chip">${h(x.b)}</span> ${h(x.name || '')}</a></p>`).join('')}
    </div>` : ''}` });
}

function projectPage(p, m) {
  const acts = actsOf(p.skript);
  // The director needs no entries: they count as free except on struck days.
  const cast = (p.personen || []).filter(x => !x.regie && !x.nur_info);
  const withEntry = cast.filter(x => {
    const v = p.verfuegbar?.[x.id];
    return v && (Object.keys(v.tage || {}).length || (v.wochentage || []).length);
  }).length;
  const folks = cast.length;
  const hasScript = !!p.drehbuch;
  const takenOver = !!p.skript_ueberblick;
  const u = p.skript_ueberblick;

  const unresolved = (text, target, goto) =>
    `<span class="open">${text}</span> \u2013 <a href="${goto}">${target}</a>`;
  const coming = (p.termine || []).filter(x => x.bestaetigt && x.iso && x.iso >= isoDate(new Date())).length;
  const datesHref = ctx.member ? '/theater/mit/zeiten' : '/theater/termine';

  /* The road as a strip: one card per step, ticked when done. The
     detail below each says where it stands and, when open, what to do. */
  const step = (n, state, href, title, detail) => `<a class="step ${state}" href="${href}">
      <span class="num">${state === 'done' ? '\u2713' : n}</span>
      <span class="name">${h(title)}</span>
      <span class="small detail">${detail}</span></a>`;
  const steps = [
    step(1, hasScript ? 'done' : 'open', '/theater/skript', t('proj.script'), hasScript
      ? t('proj.script_yes', { source: h(p.drehbuch.quelle), n: (p.drehbuch.sprecher || []).length })
      : t('proj.script_no')),
    step(2, takenOver ? 'done' : (hasScript ? 'open' : 'waits'), '/theater/besetzung', t('proj.casting'), takenOver
      ? t('proj.cast_yes', { speeches: u.repliken, people: u.personen, roles: u.rollen })
      : (hasScript ? t('proj.cast_open') : t('proj.cast_waits'))),
    step(3, folks && withEntry === folks ? 'done' : (folks ? 'open' : 'waits'), '/theater/leute', t('proj.availability'),
      folks ? t('proj.avail_n', { m: withEntry, n: folks }) : t('proj.people_no')),
    step(4, coming ? 'done' : 'open', datesHref, t('proj.dates'),
      coming ? t('proj.dates_set', { n: coming }) : t('proj.dates_none')),
  ];

  return page({ title: p.titel, nav: navDirector(p), body: `
    <p class="eyebrow">${t('proj.project')}</p><h1>${h(p.titel)}</h1>
    ${notice(m)}
    <div class="steps">${steps.join('')}</div>
    <p class="small muted">${t('proj.steps_what')}</p>

    <h2>${t('proj.language')}</h2>
    <p class="small muted">${t('proj.language_what')}</p>
    <form method="post" action="/theater/projekt" class="inline">
      <input type="hidden" name="action" value="sprache">
      <select name="language" style="max-width:16rem">
        <option value=""${!p.einstellungen?.sprache ? ' selected' : ''}>${t('proj.language_browser')}</option>
        ${LANGUAGES.map(x => `<option value="${x.code}"${
          p.einstellungen?.sprache === x.code ? ' selected' : ''}>${h(x.name)}</option>`).join('')}
      </select>
      <button type="submit" class="quiet mini">${h(t('common.save'))}</button>
    </form>

    <h2>${t('proj.period')}</h2>
    <p class="small muted">${t('proj.period_what')}</p>
    <form method="post" action="/theater/projekt">
      <input type="hidden" name="action" value="zeitraum">
      <div class="row">
        <div><label for="von">${t('proj.period_from')}</label>
          <input type="date" id="von" name="von" value="${h(p.einstellungen?.von || '')}"></div>
        <div><label for="bis">${t('proj.period_to')}</label>
          <input type="date" id="bis" name="bis" value="${h(p.einstellungen?.bis || '')}"></div>
        <div><button type="submit" class="quiet" style="margin-top:0">${h(t('common.save'))}</button></div>
      </div>
    </form>

    ${acts.length ? `<h2>${t('proj.acts')}</h2>
    <p class="small muted">${t('proj.acts_what')}</p>
    <form method="post" action="/theater/projekt">
      <input type="hidden" name="action" value="akte">
      <div class="actpick">${acts.map(a => `<label class="inline"><input type="checkbox" name="akt_${a.nr}" value="1"${
        !Array.isArray(p.einstellungen?.akte_frei) || p.einstellungen.akte_frei.includes(a.nr) ? ' checked' : ''}> ${
        h(a.nr + '. ' + (a.name || ''))}</label>`).join('')}</div>
      <button type="submit" class="quiet mini">${h(t('common.save'))}</button>
    </form>` : ''}

    <h2>${t('show.source')}</h2>
    <p class="small muted">${t('show.source_what')}</p>
    <form method="post" action="/theater/projekt">
      <input type="hidden" name="action" value="auffuehrungen">
      <div class="row">
        <div><label for="auff-url">${t('show.source_label')}</label>
          <input type="url" id="auff-url" name="url" maxlength="2000" value="${h(p.auffuehrungen?.url || '')}"
                 placeholder="https://"></div>
        <div><button type="submit" class="quiet" style="margin-top:0">${h(t('common.save'))}</button></div>
      </div>
    </form>
    ${p.auffuehrungen?.url ? `<p class="small muted">${t('show.state', {
      n: (p.auffuehrungen.liste || []).length,
      when: h(p.auffuehrungen.abgerufen ? L.date(p.auffuehrungen.abgerufen, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '\u2014') })}${
      p.auffuehrungen.fehler ? ' <span class="open">' + t(p.auffuehrungen.fehler) + '</span>' : ''}${
      (p.auffuehrungen.liste || []).length ? '<br>' + p.auffuehrungen.liste.map(x => {
        const d = new Date(x.iso + 'T00:00:00Z');
        return h(L.weekday(d.getUTCDay(), 'short') + ' ' + L.date(d, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) + ' ' + x.von + (x.notiz ? ' (' + x.notiz + ')' : ''));
      }).join(' \u00b7 ') : ''}</p>` : ''}

    <h2 id="haus">${t('venue.heading')}</h2>
    <p class="small muted">${t('venue.what')}</p>
    <form method="post" action="/theater/projekt#haus">
      <input type="hidden" name="action" value="theatertermine">
      ${VENUE_KINDS.map(art => `<label for="haus-${art}">${t('venue.' + art)}</label>
      <textarea id="haus-${art}" name="${art}" rows="${Math.min(14, 3 + (p.theatertermine || []).filter(x => x?.art === art).length)}"
        maxlength="20000" placeholder="${h(t('venue.example_' + art))}">${h(writeList(p, art, n => L.weekday(n, 'short'), t('venue.from_word')))}</textarea>`).join('')}
      <button type="submit" class="quiet mini">${h(t('common.save'))}</button>
    </form>

    <h2>${t('proj.place')}</h2>
    <p class="small muted">${t('proj.place_what')}</p>
    <form method="post" action="/theater/projekt">
      <input type="hidden" name="action" value="ort">
      <div class="row">
        <div><label for="ort">${t('proj.place_label')}</label>
          <input type="text" id="ort" name="ort" maxlength="120" value="${h(p.einstellungen?.ort || '')}"
                 placeholder="${h(t('common.place_hint'))}"></div>
        <div><button type="submit" class="quiet" style="margin-top:0">${h(t('common.save'))}</button></div>
      </div>
    </form>

    ${folks ? `<h2>${t('proj.link_company')}</h2>
      <p class="small muted">${t('proj.link_company_what')}</p>
      <div class="box">${copyLink(p.gruppenlink || '')}</div>` : ''}

    ${p.regielink ? `<h2>${t('proj.link_director')}</h2>
      <p class="small muted">${t('proj.link_director_what')}</p>
      <div class="box">${copyLink(p.regielink)}
        ${actionForm('/theater/leute', 'neuerregielink', {},
          '<button class="quiet mini" type="submit">' + h(t('proj.link_new')) + '</button>',
          { confirm: t('proj.link_new_confirm') })}
      </div>` : ''}` });
}

function uploadPage(p, m) {
  const d = p.drehbuch;
  const q = p.skript_quelle?.url ? p.skript_quelle : null;
  const u = p.skript_ueberblick;
  return page({ title: t('proj.script'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('upl.step')}</p><h1>${t(q ? 'upl.title_source' : 'upl.title')}</h1>
    ${notice(m)}
    ${q ? `<div class="box important">
      <p>${t('src.what', { url: h(q.url) })}</p>
      <p class="small muted">${sourceState(q)}</p>
      ${actionForm('/theater/skript', 'aktualisieren', {},
        `<button type="submit" onclick="this.classList.add('busy'); this.textContent = ${
          h(JSON.stringify(t('nav.script_refreshing')))}">${h(t('nav.script_refresh'))}</button>`)}
    </div>` : `<p class="muted">${t('upl.what')}</p>`}
    ${d ? `<div class="box">
      <b>${h(d.quelle)}</b>
      <table>
        <tr><th>${t('upl.doc_title')}</th><td>${
          h((d.titel || []).slice(0, 2).join(' \u00b7 ') || '\u2014')}</td></tr>
        <tr><th>${t('upl.blocks')}</th><td>${d.bloecke}</td></tr>
        ${d.sprecherstil ? `<tr><th>${t('upl.style')}</th><td>${
          t(d.sprecherstil === 'dot' ? 'upl.style_dot' : 'upl.style_colon')}</td></tr>` : ''}
        <tr><th>${t('upl.speakers')}</th><td>${
          t('upl.speakers_n', { n: (d.sprecher || []).length })}</td></tr>
        ${u ? `<tr><th>${t('upl.speeches')}</th><td>${u.repliken}</td></tr>
               <tr><th>${t('upl.people')}</th><td>${u.personen}</td></tr>` : ''}
      </table>
      <a class="btn quiet" href="/theater/besetzung">${t('upl.to_casting')}</a>
      ${p.drucklink ? `<a class="btn quiet" href="${h(p.drucklink)}/gesamt"
        rel="noopener">${t('upl.read_full')}</a>` : ''}
      ${p.drucklink && p.plan?.proben?.length ? `<a class="btn quiet"
        href="${h(p.drucklink)}/probenplan">${
        t('upl.read_plan')}</a>` : ''}
    </div>` : ''}
    ${q ? `<details><summary>${t('src.upload_instead')}</summary>` : ''}
    <form method="post" action="/theater/skript" enctype="multipart/form-data">
      <label for="file">${t('upl.field')}</label>
      <input type="file" id="file" name="file" accept=".docx,.md,.markdown,.txt" required>
      <label for="style">${t('upl.style')}</label>
      <select id="style" name="style">
        <option value="auto"${m?.key === 'r.style_unknown' ? '' : ' selected'}>${
          t('upl.style_auto')}</option>
        <option value="colon">${t('upl.style_colon')}</option>
        <option value="dot">${t('upl.style_dot')}</option>
      </select>
      <div class="small muted">${t('upl.style_what')}</div>
      <button type="submit">${t('upl.upload')}</button>
      <span class="small muted">${t('upl.replaces')}</span>
    </form>
    ${q ? `<p class="small muted">${t('src.upload_note')}</p></details>` : ''}
    ${versionList(p)}
    <p class="small muted" style="margin-top:2rem">${t('upl.format')}</p>` });
}

/* ---------------------------------------------------------------------
   The versions of the script, and what the last upload did to the plan.
   --------------------------------------------------------------------- */
const speechCount = (v) => v.repliken ?? (v.sprecher || []).reduce((a, s) => a + (s.n || 0), 0);
const changesText = (a) => a ? t('upl.changes', { changed: a.geaendert, added: a.neu, removed: a.gestrichen })
                             : t('upl.first');

function versionNotices(p) {
  const d = p.drehbuch, g = p.plan?.abgleich;
  let out = '';
  if (d?.neue_sprecher?.length)
    out += `<div class="notice error">${t('upl.new_names', { names: d.neue_sprecher.map(h).join(', ') })}</div>`;
  if (g?.unsicher?.length)
    out += `<div class="notice error">${t('upl.plan_unsure', { ids: g.unsicher.map(h).join(', ') })}</div>`;
  else if (g?.umgebaut?.length)
    out += `<div class="notice good">${t('upl.plan_rebuilt', { ids: g.umgebaut.map(h).join(', ') })}</div>`;
  return out;
}

function versionList(p) {
  const d = p.drehbuch;
  if (!d) return '';
  const older = [...(p.fassungen || [])].sort((a, b) => b.nr - a.nr);
  const all = [{ ...d, current: true }, ...older];
  if (all.length < 2) return '';
  const when = (iso) => iso ? h(L.date(iso, { dateStyle: 'medium', timeStyle: 'short' })) : '\u2014';
  const row = (v) => `<tr${v.current ? ' class="isfixed"' : ''}>
      <td><b>${h(String(v.nr || 1))}</b>${v.current ? ` <span class="chip">${t('upl.current')}</span>` : ''}</td>
      <td class="small">${when(v.hochgeladen)}</td>
      <td class="small">${h(v.quelle || '')}${v.wiederhergestellt ? `<div class="muted">${
        t('upl.restored_from', { nr: v.wiederhergestellt })}</div>` : ''}</td>
      <td class="small">${speechCount(v)}</td>
      <td class="small">${(v.nr || 1) > 1
        ? `<a href="/theater/skript/fassung/${v.nr}">${changesText(v.aenderungen)}</a>`
        : changesText(null)}</td>
      <td>${v.current ? '' : actionForm('/theater/skript', 'zurueck', { fassung: v.nr },
        '<button class="quiet mini" type="submit">' + h(t('upl.restore')) + '</button>',
        { confirm: t('upl.restore_confirm', { nr: v.nr }) })}</td>
    </tr>`;
  return `
    <h2>${t('upl.versions')}</h2>
    ${versionNotices(p)}
    <p class="small muted">${t('upl.versions_what')}</p>
    ${p.skript_quelle?.url ? `<p class="small"><b>${t('src.checked')}</b> ${p.skript_quelle.abgerufen
      ? h(L.date(p.skript_quelle.abgerufen, { dateStyle: 'medium', timeStyle: 'short' })) +
        (p.skript_quelle.meldung ? ' \u2013 ' + (p.skript_quelle.meldung.key ? t(p.skript_quelle.meldung.key, p.skript_quelle.meldung.values) : h(p.skript_quelle.meldung.text || '')) : '')
      : t('src.never')}</p>` : ''}
    <table><tr><th>${t('upl.col_version')}</th><th>${t('upl.col_uploaded')}</th>
      <th>${t('upl.col_file')}</th><th>${t('upl.col_speeches')}</th>
      <th>${t('upl.col_changes')}</th><th></th></tr>
      ${all.map(row).join('')}</table>`;
}

/* One version against the one before it: the speeches that changed,
   came in or were cut, with cue numbers old and new and the rehearsals
   they fall into. Printable as the change sheet for the company. */
function versionPage(p, v, before, diff, byCue) {
  const cue = (s) => s && s.nr != null ? String(s.nr) : '';
  const rehearsals = (s) => s && s.nr != null && byCue.has(s.nr)
    ? [...byCue.get(s.nr)].map(id => `<span class="chip">${h(id)}</span>`).join('') : '';
  const row = (it) => `<tr class="${it.kind}">
      <td class="kind small">${t('ver.' + it.kind)}</td>
      <td class="small">${cue(it.old)}${it.old && it.new && cue(it.old) !== cue(it.new)
        ? ' \u2192 ' + cue(it.new) : (!it.old ? cue(it.new) : '')}</td>
      <td><b>${h((it.new || it.old).who)}</b></td>
      <td>${it.old ? `<del>${h(it.old.text)}</del>` : ''}</td>
      <td>${it.new ? `<ins>${h(it.new.text)}</ins>` : ''}</td>
      <td>${rehearsals(it.new || it.old)}</td>
    </tr>`;
  const hunks = diff.hunks.map(hk => hk.items.map(row).join('')).join(
    `<tr class="gap"><td colspan="6"></td></tr>`);
  return page({ title: t('ver.title', { nr: v.nr, before: before.nr }), nav: navDirector(p), body: `
    <p class="eyebrow"><a href="/theater/skript">${t('ver.back')}</a></p>
    <h1>${t('ver.title', { nr: v.nr, before: before.nr })}</h1>
    <p class="muted">${t('ver.files', { before: h(before.quelle || ''), now: h(v.quelle || '') })}</p>
    <p>${t('ver.summary', { changed: diff.changed, added: diff.added, removed: diff.removed,
                             equal: diff.equal })}</p>
    ${diff.hunks.length ? `<table class="diff"><tr><th></th><th>${t('ver.col_cue')}</th>
        <th>${t('ver.col_who')}</th><th>${t('ver.col_old')}</th><th>${t('ver.col_new')}</th>
        <th>${t('ver.col_rehearsal')}</th></tr>${hunks}</table>`
      : `<p class="muted">${t('ver.none')}</p>`}
    <p class="small muted">${t('ver.print')}</p>` });
}


function castPage(p, m, unresolved = []) {
  const unresolvedSet = new Set(unresolved);
  const d = p.drehbuch;
  if (!d) return page({ title: t('cast.title'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('cast.step')}</p><h1>${t('cast.title')}</h1>
    <div class="notice error">${t('cast.no_script')}</div>` });

  const ARTEN = [
    ['person',     t('cast.kind_person')],
    ['rolle',      t('cast.kind_role')],
    ['alias',      t('cast.kind_alias')],
    ['gruppe',    t('cast.kind_group')],
    ['ignorieren', t('cast.kind_ignore')],
    ['auto',       t('cast.kind_auto')],
  ];

  const z = p.zuordnung || {};
  const people = (d.sprecher || []).map(x => x.token)
    .filter(k => (z[k]?.art || 'person') === 'person');
  // The actor's name is kept on the company page; here it is only shown.
  const personName = (token) => (p.personen || []).find(x => x.b === token)?.name || '';
  const targets = (d.sprecher || []).map(x => x.token);

  const row = (x) => {
    const e = z[x.token] || { art: 'person' };
    const isPerson = (e.art || 'person') === 'person';
    const stuck = unresolvedSet.has(x.token);
    return `<tr${stuck ? ' class="stuck"' : ''}>
      <td><span class="chip">${h(x.token)}</span>
          <div class="small muted">${t('cast.times', { n: x.n })}</div>
          ${stuck ? '<div class="small open">' + h(t('cast.stuck')) + '</div>' : ''}</td>
      <td><select name="art_${h(x.token)}" class="kindsel">${ARTEN.map(([w, txt]) =>
            `<option value="${w}"${e.art === w ? ' selected' : ''}>${txt}</option>`
            ).join('')}</select></td>
      <td><select name="ziel_${h(x.token)}" class="targetsel"${isPerson ? ' hidden' : ''}>
            <option value="">\u2014</option>
            ${targets.filter(y => y !== x.token).map(y =>
              `<option value="${h(y)}"${y === e.ziel ? ' selected' : ''}>${h(y)}</option>`
              ).join('')}
          </select></td>
      <td class="small muted">${isPerson ? h(personName(x.token)) : ''}</td>
    </tr>`;
  };

  return page({ title: t('cast.title'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('cast.step')}</p><h1>${t('cast.title_long')}</h1>
    ${notice(m)}
    ${unresolved.length ? `<div class="notice error">
      <b>${t('cast.open_title')}</b> ${unresolved.map(h).join(', ')} ${t('cast.open_where')}
      <div class="small" style="margin-top:.4rem">${t('cast.open_what')}</div>
    </div>` : ''}
    <p class="muted">${t('cast.what')}</p>
    <div class="box small">
      ${t('cast.help_person')}<br>
      ${t('cast.help_role')}<br>
      ${t('cast.help_alias')}<br>
      ${t('cast.help_group')}<br>
      ${t('cast.help_none')}<br>
      ${t('cast.help_auto')}
    </div>
    <form method="post" action="/theater/besetzung" id="bes">
      <table>
        <tr><th>${t('cast.col_name')}</th><th>${t('cast.col_is')}</th>
            <th>${t('cast.col_of')}</th><th>${t('cast.col_actor')}</th></tr>
        ${(d.sprecher || []).map(row).join('')}
      </table>
      <button type="submit">${t('cast.take_over')}</button>
    </form>
    ${people.length ? `<p class="small muted">${t('cast.results_in',
      { n: people.length, folks: people.map(h).join(', ') })} ${t('cast.names_where')}</p>` : ''}
    <script>
    // The target field belongs to role and spelling. What does not fit
    // is hidden, not merely ignored.
    [].forEach.call(document.querySelectorAll('#bes tr'), function (tr) {
      var art = tr.querySelector('select.kindsel');
      if (!art) return;
      var target = tr.querySelector('select.targetsel');
      function richte() {
        var a = art.value;
        if (target) target.hidden = (a !== 'rolle' && a !== 'alias');
      }
      art.addEventListener('change', richte);
      richte();
    });
    <\/script>` });
}

/* ---------------------------------------------------------------------
   What actually comes up in this rehearsal?

   The plan page names the cast and the minutes; whether the cut is any
   good shows only in the text. In colour is whoever is present - all the
   pale parts are read out by the director.
   --------------------------------------------------------------------- */
function passagesPage(p, d, m, opt = {}) {
  const pr = d.rehearsal;
  const nav = opt.member ? navMember(p, opt.member) : navDirector(p);
  const tabbar = opt.member ? memberTabbar(p, opt.member) : '';
  const back = opt.member ? '/theater/mit/zeiten' : '/theater/plan';

  const speech = (b) => {
    const classes = ['line'];
    if (b.chorus) classes.push('chorus');
    else if (b.own) classes.push('own');
    else classes.push('readout');
    if (b.cut) classes.push('cut');
    return `<div class="${classes.join(' ')}">
      ${b.continuation ? '' : `<span class="speaker">${
        h(b.role) || h(b.who) || 'ALLE'}${
        b.role && b.who && b.who !== b.role ? ' · ' + h(b.who) : ''}${
        b.carriesOn ? ' ' + h(t('text.carries_on')) : ''}${
        b.own || b.chorus ? '' : ' ' + h(t('text.director_reads'))}</span>`}
      <span class="words">${h(b.text)}</span></div>`;
  };

  const block = (b) => {
    if (b.kind === 'speech') return speech(b);
    if (b.kind === 'chapter') return `<h4>${h(b.text)}</h4>`;
    if (b.kind === 'table') return `<table class="twocol">
      <tr><th>${t('text.backstage')}</th><th>${t('text.onstage')}</th></tr>
      ${b.rows.map(r => `<tr><td>${r.backstage.map(block).join('')}</td>
          <td>${r.onstage.map(block).join('')}</td></tr>`).join('')}</table>`;
    return `<div class="direction">${h(b.text)}</div>`;
  };

  const scene = (sc) => `
    <div class="scenehead">
      <h3>${t('text.scene', { n: sc.szene })}</h3>
      <span class="small muted">${t('text.scene_head', {
        act: h(sc.act), from: sc.nr_von, to: sc.nr_bis,
        min: Math.round(sc.minuten || 0),
        substitution: L.percent(sc.ersatz_anteil || 0) })}</span>
    </div>
    ${sc.missing.length ? `<p class="small muted">${t('text.reads_for',
      { folks: sc.missing.map(h).join(', ') })}</p>` : ''}
    ${sc.silent.length ? `<p class="small muted">${t('text.silent_scene',
      { folks: sc.silent.map(h).join(', ') })}</p>` : ''}
    ${sc.parts.length ? sc.parts.map(block).join('')
      : `<p class="muted">${t('text.no_text')}</p>`}`;

  return page({ title: t('text.title', { id: pr.id }), nav, tabbar, body: `
    <p class="eyebrow"><a href="${back}">${opt.member ? t('text.back_member') : t('text.back')}</a></p>
    <h1>${t('text.title', { id: h(pr.id) })}</h1>
    ${notice(m)}
    <p>${pr.gruppe.map(x => `<span class="chip">${h(x)}</span>`).join('')}</p>
    ${optionalLine(substitutesOf(p.skript, pr))}
    ${historyLine(historyOf(p, pr))}
    ${opt.member && pr.gruppe.includes(opt.member.b) ? `<p><a class="btn" href="/theater/mit/heft?probe=${encodeURIComponent(pr.id)}">${h(t('text.learn_this'))}</a>
      <span class="small muted">${t('text.learn_this_what')}</span></p>` : ''}
    <p class="small muted">${t('text.figures', {
        scenes: (pr.szenen || []).length,
        min: Math.round(pr.minuten || 0),
        substitution: L.percent(pr.ersatz_anteil || 0) })}<br>
      ${t('text.counted', { own: d.sum.own })}${
      d.sum.foreign ? t('text.counted_read', { n: d.sum.foreign }) : ''}${
      d.sum.chorus ? t('text.counted_chorus', { n: d.sum.chorus }) : ''}.
      ${d.silent.length ? t('text.silent', { folks: d.silent.map(h).join(', ') }) : ''}
      ${pr.nachlese ? t('text.gleaning') : ''}</p>
    ${pr.notiz ? `<div class="box small"><b>${t('text.note')}</b><br>${
      h(pr.notiz)}</div>` : ''}
    <p class="small muted">${t('text.legend')}</p>
    ${d.scenes.map(scene).join('')}
    <p class="eyebrow" style="margin-top:2rem"><a href="${back}">${
      opt.member ? t('text.back_member') : t('text.back_long')}</a></p>` });
}

/* ---------------------------------------------------------------------
   The audiobook: having the play spoken.

   For the director only - it spends credit in somebody's account. The
   key is kept with the project; the page says so, and offers a button to
   remove it.
   --------------------------------------------------------------------- */
function audiobookPage(p, { voices, people, jobState, rehearsals, models, acts }, m) {
  const ab = p.hoerbuch || {};
  const hasKey = !!ab.schluessel;
  const chosen = ab.stimmen || {};

  const voicePick = (person) => `<select name="stimme_${h(person.id)}">
    <option value="">${h(t('ab.no_voice'))}</option>
    ${voices.map(x => `<option value="${h(x.id)}"${
      chosen[person.id] === x.id ? ' selected' : ''}>${h(x.name)}${
      x.description ? ' \u2013 ' + h(x.description) : ''}</option>`).join('')}
  </select>`;

  const progress = jobState ? `
    <div class="box">
      <b>${t(jobState.what.key, jobState.what.values)}</b> \u2013 ${t('ab.progress',
        { done: jobState.done, total: jobState.total })}
      ${jobState.skipped
        ? t('ab.skipped', { n: jobState.skipped }) : ''}
      <div class="bar"><i style="width:${
        Math.round(jobState.done / (jobState.total || 1) * 100)}%"></i></div>
      <div class="small muted" id="hbzuletzt">${h(jobState.lastLine || '')}</div>
      <div class="small muted">${t('ab.generated',
        { mb: L.number(jobState.bytes / 1048576, 1) })}
        ${jobState.running ? t('ab.running')
                       : jobState.error ? t('ab.cancelled') : t('ab.done')}</div>
      ${jobState.error ? `<div class="notice error">${h(jobState.error)}</div>` : ''}
      ${jobState.running ? actionForm('/theater/hoerbuch', 'abbrechen', {},
        '<button class="quiet mini">' + h(t('ab.cancel')) + '</button>') : ''}
      ${jobState.bytes ? `<p><a href="/theater/hoerbuch/datei/${h(jobState.file)}">${
        t('ab.listen', { file: h(jobState.file) })}</a></p>` : ''}
    </div>
    ${jobState.running ? `<script>
      setInterval(function () {
        fetch('/theater/hoerbuch/stand').then(function (r) { return r.json(); })
          .then(function (d) { if (!d || !d.running) location.reload();
            else { var b = document.querySelector('.bar i');
                   if (b) b.style.width = Math.round(d.done / (d.total || 1) * 100) + '%';
                   var z = document.getElementById('hbzuletzt');
                   if (z) z.textContent = d.lastLine || ''; } });
      }, 4000);
    <\/script>` : ''}` : '';

  return page({ title: t('ab.title'), nav: navDirector(p), body: `
    <h1>${t('ab.title')}</h1>
    ${notice(m)}
    <p class="muted">${t('ab.what')}</p>

    ${progress}

    <h2>${t('ab.step_key')}</h2>
    <p class="small muted">${t('ab.key_what')}</p>
    <form method="post" action="/theater/hoerbuch">
      <input type="hidden" name="action" value="schluessel">
      <label for="schluessel">${t('ab.key')}</label>
      <input type="password" id="schluessel" name="schluessel" autocomplete="off"
             class="keyfield" placeholder="${hasKey
               ? h(t('ab.key_stored')) : 'sk_\u2026'}">
      <button type="submit">${hasKey
        ? t('ab.change') : t('common.save')}</button>
    </form>
    ${hasKey ? actionForm('/theater/hoerbuch', 'schluessel_weg', {},
      '<button class="quiet mini">' + h(t('ab.remove_key')) + '</button>',
      { confirm: t('ab.remove_key_confirm') }) : ''}

    ${!hasKey ? '' : `
    <h2>${t('ab.step_voices')}</h2>
    ${!voices.length ? `<div class="notice error">${t('ab.no_voices')}</div>` : `
    <p class="small muted">${t('ab.voices_what')}</p>
    <form method="post" action="/theater/hoerbuch">
      <input type="hidden" name="action" value="voices">
      <table class="voices">
        ${people.map(x => `<tr>
          <td><b>${x.isNarrator ? t('ab.narrator') : h(x.name)}</b>${x.roles.length
            ? `<div class="small muted">${t('ab.plays',
                { roles: x.roles.map(h).join(', ') })}</div>` : ''}
            ${x.isNarrator ? `<div class="small muted">${t('ab.narrator_what')}</div>` : ''}</td>
          <td>${voicePick(x)}</td></tr>`).join('')}
      </table>
      <label for="modell">${t('ab.model')}</label>
      <select id="modell" name="modell">
        ${models.map(([w, txt]) => `<option value="${h(w)}"${
          (ab.modell || 'eleven_v3') === w ? ' selected' : ''}>${h(txt)}</option>`
          ).join('')}
      </select>
      <button type="submit">${t('ab.save_voices')}</button>
    </form>

    <h2>${t('ab.step_generate')}</h2>
    <p class="small muted">${t('ab.generate_what')}</p>
    <form method="post" action="/theater/hoerbuch"${jobState?.running
      ? ' onsubmit="return false"' : ''}>
      <input type="hidden" name="action" value="erzeugen">
      <select name="umfang">
        ${(rehearsals || []).map(x => `<option value="rehearsal:${h(x.id)}">${
          h(t('ab.pick_rehearsal', { id: x.id, group: x.gruppe.join(', '),
                                 min: Math.round(x.minuten || 0) }))}</option>`).join('')}
        ${(acts || []).map(n => `<option value="akt:${n}">${
          t('ab.act_n', { n })}</option>`).join('')}
        <option value="alles">${t('ab.everything')}</option>
      </select>
      <button type="submit"${jobState?.running ? ' disabled' : ''}>${
        t('ab.speak_it')}</button>
    </form>`}`}` });
}

/* The sign of each kind of date, in the list of dates and in a shared plan. */
const KIND_SIGN = { probe: '\u{1F3AD}', buehne: '\u{1F528}', show: '\u{1F39F}\uFE0F', sonstiges: '\u2139\uFE0F' };

function companyPage(p, m, base) {
  const fromPlan = new Set();
  for (const pr of p.plan?.proben || []) for (const b of pr.gruppe) fromPlan.add(b);
  const known = new Set((p.personen || []).map(x => x.b));
  const missing = [...fromPlan].filter(b => !known.has(b)).sort();
  const link = p.gruppenlink || '';

  const row = (x) => {
    const v = p.verfuegbar?.[x.id];
    const evenings = Object.values(v?.tage || {}).filter(x => x && x.von).length;
    const wochentags = (v?.wochentage || []).length;
    return `<tr>
      <td><span class="chip">${h(x.b)}</span>
        ${x.funktion ? `<div class="small muted">${h(x.funktion)}</div>` : ''}</td>
      <td>${actionForm('/theater/leute', 'aendern', { id: x.id },
        `<input type="text" name="name" value="${h(x.name || '')}"
               placeholder="${h(t('comp.name_hint'))}">
        <span class="role">
        <label class="inline"><input type="checkbox" name="regie" value="1"${
          x.regie ? ' checked' : ''}> ${h(t('comp.director'))}</label>
        <label class="inline"><input type="checkbox" name="assistenz" value="1"${
          x.assistenz ? ' checked' : ''}> ${h(t('comp.assistant'))}</label>
        <label class="inline" title="${h(t('comp.info_what'))}"><input type="checkbox" name="nur_info" value="1"${
          x.nur_info ? ' checked' : ''}> ${h(t('comp.info'))}</label>
        </span>
        <button class="quiet mini" type="submit">${h(t('common.save'))}</button>`, { cssClass: 'person' })}
        ${(x.regie || x.assistenz || x.nur_info) && x.token ? `<details class="small personal">
          <summary>${h(t('comp.show_link'))}</summary>
          ${t('comp.personal_link', { who: h(x.name || x.b) })}
          ${copyLink((base || '') + '/theater/ich/' + x.token)}</details>` : ''}</td>
      <td class="small">${x.regie
        ? `<span class="muted">${t('comp.director_always')}</span>`
        : x.nur_info ? `<span class="muted">${t('comp.info_state')}</span>`
        : evenings
        ? `<span style="color:var(--good)">${t('comp.evenings', { n: evenings })}</span>`
        : (wochentags
            ? `<span style="color:var(--good)">${t('comp.entered')}</span>`
            : `<span class="open">${t('comp.still_missing')}</span>`)}</td>
      <td>${actionForm('/theater/leute', 'loeschen', { id: x.id },
        '<button class="quiet mini" type="submit">' + h(t('comp.remove')) + '</button>',
        { confirm: t('comp.remove_confirm', { who: x.b }) })}</td>
    </tr>`;
  };

  return page({ title: t('comp.title'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('comp.who')}</p><h1>${t('comp.title')}</h1>
    ${notice(m)}
    ${link ? `<div class="box important">
      <b>${t('comp.link_title')}</b>
      <p class="small muted" style="margin:.4rem 0 .6rem">${t('comp.link_what')}</p>
      ${copyLink(link)}
      ${actionForm('/theater/leute', 'neuerlink', {},
        '<button class="quiet mini" type="submit">' + h(t('comp.link_new')) + '</button>',
        { confirm: t('comp.link_new_confirm') })}
    </div>` : ''}
    ${missing.length ? `<div class="notice error">${t('comp.missing',
      { folks: missing.map(h).join(', ') })}</div>` : ''}
    ${(p.personen || []).length ? `
      <table class="company"><tr><th>${t('comp.col_short')}</th><th>${t('comp.col_name')} \u00b7 ${t('comp.col_role')}</th>
        <th>${t('comp.col_available')}</th><th></th></tr>
      ${p.personen.map(row).join('')}</table>
      <p class="small muted">${t('comp.comes_from')} ${t('comp.director_what')}</p>`
      : `<p class="muted">${t('comp.nobody')}</p>`}

    <h2>${t('comp.add')}</h2>
    <form method="post" action="/theater/leute">
      <input type="hidden" name="action" value="neu">
      <div class="row">
        <div><label for="b">${t('comp.col_short')}</label>
          <input type="text" id="b" name="b" required
                 placeholder="${h(missing[0] || t('comp.as_in_script'))}"></div>
        <div><label for="name">${t('comp.col_name')}</label>
          <input type="text" id="name" name="name"
                 placeholder="${h(t('comp.full_name'))}"></div>
      </div>
      <button type="submit">${t('comp.create')}</button>
    </form>` });
}

/* ---------- company member: coming in through the group link ---------- */

function pickNamePage(project, token, m, zu = '') {
  const folks = (project.personen || []).slice()
    .sort((a, b) => (a.name || a.b).localeCompare(b.name || b.b, L.locale));
  return page({ title: project.titel, narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('pick.title')}</h1>
    <p class="muted">${t('pick.what')}</p>
    ${notice(m)}
    ${folks.length ? `<div class="box">
      ${folks.map(x => `<form method="post" action="/theater/gruppe/${
        h(token)}" class="choice">
        <input type="hidden" name="person" value="${h(x.id)}">${zu ? `
        <input type="hidden" name="zu" value="${h(zu)}">` : ''}
        <button type="submit" class="quiet wide">
          <span class="chip">${h(x.b)}</span> ${h(x.name || '')}
        </button></form>`).join('')}
    </div>` : `<p class="muted">${t('pick.nobody')}</p>`}` });
}

/* The member's navigation. The first entry is the person one is
   working for - as a list of everyone in the company, so that two
   people sitting together can switch without a word of explanation. */
const navMember = (project, person) => {
  const folks = [...(project.personen || [])]
    .sort((a, b) => (a.name || a.b).localeCompare(b.name || b.b, L.locale));
  const picker = folks.length > 1 ? `<form method="post" action="/theater/mit" class="whopick">
    <input type="hidden" name="action" value="wechseln">
    <select name="person" onchange="this.form.submit()" autocomplete="off" aria-label="${h(t('mem.switch_who'))}">
      ${folks.map(x => `<option value="${h(x.id)}"${x.id === person.id ? ' selected' : ''}>${
        h(x.name || x.b)}</option>`).join('')}
    </select>
    <noscript><button class="quiet mini">${h(t('mem.switch_go'))}</button></noscript>
  </form>` : `<a href="/theater/mit">${h(person.name || person.b)}</a>`;
  void picker;      // switching person lives on the settings page
  return '';
};

/* The bar at the bottom of a phone screen: the four places a member
   goes. On a desk the links in the head do the same, and the bar is
   hidden. The current page is marked. */
const DIRECTING = ['/theater/projekt', '/theater/leute', '/theater/skript', '/theater/besetzung', '/theater/plan',
  '/theater/termine', '/theater/kommentare', '/theater/drucken', '/theater/hoerbuch', '/theater/fassungen', '/theater/text', '/theater/requisiten'];
const barOf = (items) => `<nav class="tabbar">${items.map(([href, label, ico, aria, on]) =>
  `<a href="${href}"${on ?? (pfad === href || pfad.startsWith(href.split('?')[0])) ? ' class="on"' : ''}${
    aria ? ` aria-label="${h(aria)}" title="${h(aria)}"` : ''}>
    ${icon(ico)}${label ? `<span>${h(label).replace(/\n/g, '<br>')}</span>` : ''}</a>`).join('')}${
  // whose view this is - screenshots and borrowed phones say it at once
  ctx.who ? `<div class="tabwho${ctx.who.real ? ' as' : ''}">${ctx.who.real
    ? t('nav.who_as', { name: h(ctx.who.name), real: h(ctx.who.real) }) : h(ctx.who.name)}</div>` : ''}</nav>`;
// the old dates page (/theater/mit/termine) stays reachable, not listed.
// "Stück" is the whole play: the rehearsal plan where there is one, the
// play on the screen otherwise.
/* "Play": the whole script as the document, with the full bar - start,
   more, checking, go to page, back and forward to one's own lines. */
const playHref = (project) => project?.druck_token
  ? `/theater/druck/${h(project.druck_token)}/gesamt` : '/theater/mit/stueck';
/* The rehearsal plan (the start page) comes first; the notes sit in
   the settings menu behind the gear. */
const memberItems = (project) => [
  ['/theater/mit', t('navm.tab_plan'), 'list', '', pfad === '/theater/mit'],
  ['/theater/mit/zeiten', t('navm.tab_avail'), 'calendar'],
  ['/theater/mit/heft', t('navm.tab_book'), 'book'],
  [playHref(project), t('navm.tab_play'), 'play'],
];
const directItem = () => ['/theater/projekt', t('navm.tab_direct'), 'clapper', '',
  DIRECTING.some(x => pfad === x || pfad.startsWith(x + '/'))];
const gearItem = () => ['/theater/einstellungen?z=' + encodeURIComponent(pfad), '', 'gear', t('nav.settings')];
/* Two roles: a member, and the director (with the assistant). What only
   the director sees sits behind one item of its own. */
const memberTabbar = (project, person) => barOf([...memberItems(project),
  ...(ctx.regieProject === project.id || ctx.directorProject === project.id ? [directItem()] : []),
  gearItem()]);
/* On the director's pages: with a member's identity the same bar, by the
   access code alone only the director's place and the settings. */
const directorTabbar = () => barOf([...(ctx.member ? memberItems() : []), directItem(), gearItem()]);

/* The invitation to put the pages on the phone as an app. Shown on a
   member's pages while they run in a browser tab, not once installed;
   "later" keeps it away for two weeks. Chrome and friends can prompt;
   Safari on the iPhone needs to be told the way. */
const installBanner = () => `<div class="pwasheet" id="pwabanner" hidden><div class="inner">
    <b>${ctx.app ? t('pwa.install_title_play', { title: h(ctx.app.title) }) : t('pwa.install_title')}</b>
    <p class="small muted">${t('pwa.install_what')}</p>
    <p class="small how" hidden></p>
    <button type="button" class="big" id="pwa-install">${h(t('pwa.install'))}</button>
    <button type="button" class="quiet mini" id="pwa-later">${h(t('pwa.later'))}</button>
  </div></div>
  <script>
  (function () {
    var box = document.getElementById('pwabanner'); if (!box) return;
    var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    var later = 0; try { later = Number(localStorage.getItem('pwa-later') || 0); } catch (e) {}
    if (standalone || Date.now() - later < 14 * 86400000) return;
    var deferred = null;
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    box.hidden = false;
    document.getElementById('pwa-install').addEventListener('click', function () {
      if (deferred) { deferred.prompt(); deferred.userChoice.then(function (c) { box.hidden = true; deferred = null;
        if (c && c.outcome === 'accepted') document.dispatchEvent(new CustomEvent('app-installiert')); }); return; }
      var how = box.querySelector('.how');
      how.textContent = ios ? ${JSON.stringify(t('pwa.ios'))} : ${JSON.stringify(t('pwa.android'))};
      how.hidden = false;
    });
    document.getElementById('pwa-later').addEventListener('click', function () {
      try { localStorage.setItem('pwa-later', String(Date.now())); } catch (e) {}
      box.hidden = true;
    });
  })();
  </script>`;

/* Reminders on by default. A browser asks for notifications only after
   a tap, so: once allowed, the reminder (daily at 19:00 unless chosen
   otherwise) is switched on by itself; right after installing, and on
   the first start of the installed app, one card asks for that tap.
   Not while working as somebody else (the phone would take their
   reminders), and never again once switched off on this phone - the
   part book's switch notes that (erinnerung-aus:<person>). */
const remindCard = () => !ctx.push || ctx.who?.real ? '' : `<div class="pwasheet" id="remindcard" hidden><div class="inner">
    <b>${t('push.auto_title')}</b>
    <p class="small muted">${t('push.auto_what', { zeit: h(ctx.push.zeit) })}</p>
    <button type="button" class="big" id="remind-yes">${h(t('push.auto_on'))}</button>
    <button type="button" class="quiet mini" id="remind-no">${h(t('push.auto_no'))}</button>
  </div></div>
  <script>
  (function () {
    var P = ${JSON.stringify(ctx.push).replace(/</g, '\\u003c')};
    var card = document.getElementById('remindcard');
    if (!card || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
    var OFF = 'erinnerung-aus:' + P.b;
    try { if (localStorage.getItem(OFF)) return; } catch (e) {}
    var standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    var ASKED = 'erinnerung-gefragt:' + P.b, asked = false;
    try { asked = !!localStorage.getItem(ASKED); } catch (e) {}
    var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    var keyBytes = function (s) {
      var pad = '='.repeat((4 - s.length % 4) % 4), raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
      var out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out;
    };
    var on = function () {
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s) {
          return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(P.key) });
        });
      }).then(function (sub) {
        var j = sub.toJSON();
        return fetch('/theater/mit/erinnerung', { method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ action: 'an', endpoint: sub.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
                                      zeit: P.zeit, zone: zone }).toString() });
      }).catch(function () {});
    };
    var ask = function () {
      if (asked) return;
      asked = true; try { localStorage.setItem(ASKED, '1'); } catch (e) {}
      card.hidden = false;
    };
    document.getElementById('remind-yes').onclick = function () {
      card.hidden = true;
      Notification.requestPermission().then(function (perm) { if (perm === 'granted') on(); });
    };
    document.getElementById('remind-no').onclick = function () {
      try { localStorage.setItem(OFF, '1'); } catch (e) {}
      card.hidden = true;
    };
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      if (sub && P.endpoints.indexOf(sub.endpoint) >= 0) return;
      if (Notification.permission === 'granted') return on();
      if (Notification.permission === 'default' && standalone) ask();
    }).catch(function () {});
    document.addEventListener('app-installiert', function () { if (Notification.permission === 'default') ask(); });
  })();
  </script>`;

/* Shown by the service worker when the network is gone. */
const offlinePage = () => page({ title: t('pwa.offline_t'), narrow: true, body: `
    <p class="eyebrow">${t('app.name')}</p>
    <h1>${t('pwa.offline_t')}</h1>
    <p class="muted">${t('pwa.offline')}</p>
    <p><a class="btn quiet" href="/theater/mit">${t('pwa.retry')}</a></p>` });

/* The member's start page: what the director has to say, for the
   director and the assistant the notices of who cannot come to an
   ensemble rehearsal (until read), and the whole rehearsal plan of the
   company from today to the last performance - each date with what is
   rehearsed and who comes, marked "in it". An ensemble rehearsal has
   everybody in it: "in it" opens "I cannot" (opt.offen), and who cannot
   is asked to tell the director in person. */
function memberPage(project, person, m, realSelf, opt = {}) {
  const v = project.verfuegbar?.[person.id] || {};
  const evenings = Object.values(v.tage || {}).filter(x => x && x.von).length;
  const who = person.name || person.b;
  const first = String(who).trim().split(/\s+/)[0] || who;
  const mayDirect = (ctx.regieProject === project.id || ctx.directorProject === project.id) && !ctx.who?.real;
  const today = isoDate(new Date());
  const plan = project.plan?.proben || [];
  const coming = (project.termine || []).filter(x => x.bestaetigt && x.iso && x.iso >= today)
    .sort((a, b) => (a.iso + (a.von || '')).localeCompare(b.iso + (b.von || '')));
  const day = (iso, style = 'short') => { const d = new Date(iso + 'T00:00:00Z');
    return { wd: L.weekday(d.getUTCDay(), style), date: L.date(d, { day: 'numeric', month: 'numeric' }) }; };
  const dayLink = iso => '/theater/mit/zeiten?tag=' + encodeURIComponent(iso);
  const titleOf = x => x.frei ? freeTitle(project, x) : x.probe_id;
  const nameOf = b => { const x = (project.personen || []).find(p => p.b === b); return x?.name || b; };

  const info = project.regie_info?.text || '';
  const infoBox = mayDirect ? `<section class="box home-info">
      <form method="post" action="/theater/mit">
        <input type="hidden" name="action" value="info">
        <label for="regie-info" class="home-h">${t('home.info_title')}</label>
        <textarea id="regie-info" name="text" rows="4" maxlength="2000">${h(info)}</textarea>
        <div class="home-row"><span class="small muted">${t('home.info_who')}</span>
          <button type="submit" class="mini">${h(t('common.save'))}</button></div>
      </form></section>`
    : info ? `<section class="box home-info">
      <div class="home-row"><h2 class="home-h">${t('home.info_title')}</h2>${project.regie_info.zeit
        ? `<span class="small muted">${h(day(project.regie_info.zeit.slice(0, 10)).date)}</span>` : ''}</div>
      <p class="home-infotext">${h(info)}</p></section>` : '';

  const vote = (x, answer, label, cls) => actionForm('/theater/mit', 'abstimmen', { probe: x.probe_id, antwort: answer },
    `<button type="submit" class="${cls}">${h(label)}</button>`);
  /* for the director and the assistant: who cannot come, until read */
  const unread = mayDirect ? (project.absagen || []).filter(n => !n.gelesen) : [];
  const noticeBox = unread.length ? `<section class="box home-absagen">
      <p class="home-h vote">${t('abs.title')}</p>
      ${unread.map(n => `<div class="home-row">
        <span>${t(n.zurueck ? 'abs.back_line' : 'abs.line', { name: '<b>' + h(nameOf(n.b)) + '</b>',
          date: h(day(n.iso).wd + ' ' + day(n.iso).date) })}</span>
        ${actionForm('/theater/mit', 'gelesen', { id: n.id }, `<button type="submit" class="quiet mini">${h(t('abs.read'))}</button>`)}
      </div>`).join('')}
    </section>` : '';
  // whoever has entered no evening yet is asked for that, too
  const callBox = !person.regie && !onlyInformed(person) && !evenings ? `<div class="box important callout">
      <p><b>${t('mem.call_title')}</b></p>
      <p class="small muted">${t('mem.call_what')}</p>
      <a class="btn big" href="/theater/mit/zeiten">${t('mem.call_go')}</a>
    </div>` : '';

  // each kind of date its colour and its sign: rehearsal, set building, performance, other
  const sign = kind => `<span class="kind" aria-hidden="true">${KIND_SIGN[kind]}</span>`;
  // directors and those only informed are in nothing and answer nothing
  const aside = !!person.regie || onlyInformed(person);
  /* the whole plan: every fixed date from today, and the performances */
  const shareLines = [];
  const rows = [
    ...coming.map(x => ({ iso: x.iso, von: x.von || '', x })),
    ...(project.auffuehrungen?.liste || []).filter(a => a?.iso >= today).map(a => ({ iso: a.iso, von: a.von || '', show: a })),
    // the dates in the house fill the list of whoever only follows the dates (the stage crew);
    // the company finds them in the calendar
    ...(onlyInformed(person) ? (project.theatertermine || []).filter(v => v?.iso >= today && VENUE_KINDS.includes(v.art))
      .map(v => ({ iso: v.iso, von: v.von || '', house: v })) : []),
  ].sort((a, b) => (a.iso + a.von).localeCompare(b.iso + b.von)).map(r => {
    const d = day(r.iso);
    if (r.house) {
      const v = r.house, time = v.von && v.bis ? t('date.clock', { from: v.von, to: v.bis }) : v.von ? t('venue.from', { time: v.von }) : '';
      return `<div class="home-item house ${h(v.art)}"><div class="home-date"><a class="home-link" href="${dayLink(r.iso)}">
        <span class="home-day"><span class="small">${h(d.wd)}</span><b>${h(d.date)}</b></span>
        <span class="home-what"><b>${sign(v.art)}${h(v.text || t('venue.' + v.art))}</b><span class="small muted">${
          [t('venue.' + v.art), time].filter(Boolean).map(h).join(' \u00b7 ')}</span></span></a></div></div>`;
    }
    // the same line as plain text, for sharing the plan in a chat
    shareLines.push(r.show
      ? KIND_SIGN.show + ' ' + [`*${d.wd} ${d.date}* ${r.show.von || ''}`.trim(), t('show.title'), r.show.notiz].filter(Boolean).join(' \u00b7 ')
      : KIND_SIGN.probe + ' ' + [`*${d.wd} ${d.date}* ${r.x.von && r.x.bis ? t('date.clock', { from: r.x.von, to: r.x.bis }) : ''}`.trim(),
          titleOf(r.x), r.x.ort].filter(Boolean).join(' \u00b7 '));
    const when = `<span class="home-day"><span class="small">${h(d.wd)}</span><b>${h(d.date)}</b></span>`;
    if (r.show) return `<div class="home-item show"><div class="home-date"><a class="home-link" href="${dayLink(r.iso)}">${when}
        <span class="home-what"><b>${sign('show')}${t('show.title')} ${h(r.show.von)}</b>${
          r.show.notiz ? `<span class="small muted">${h(r.show.notiz)}</span>` : ''}</span></a></div></div>`;
    const x = r.x;
    const group = x.gruppe || plan.find(p => p.id === x.probe_id)?.gruppe || [];
    const own = x.frei ? x.zeiten?.[person.b] : null;
    const anchor = 'p-' + String(x.probe_id).replace(/[^A-Za-z0-9_-]/g, '');
    let badge = '', extra = '', who = '';
    if (isEnsemble(x)) {
      const c = ensembleCount(project, x);
      who = c.nein.length ? t('ens.who_except', { names: c.nein.map(p => p.name || p.b).join(', ') }) : t('ens.who_all');
      if (!aside && x.antworten?.[person.b] === 'nein') {
        badge = `<span class="tag">${t('ens.row_no')}</span>`;
        extra = `<div class="home-extra sorry"><b>${t('ens.sorry_title')}</b><span>${t('ens.sorry_what')}</span>${
          vote(x, 'ja', t('ens.back'), 'linkish')}</div>`;
      } else if (!aside && opt.offen === x.probe_id) {
        badge = `<span class="tag in">${t('home.badge_in')}</span>`;
        extra = `<div class="home-extra"><span class="small">${t('ens.in_hint')}</span>${
          vote(x, 'nein', t('ens.cannot'), 'quiet cannot')}<a class="small" href="/theater/mit#${anchor}">${t('ens.keep')}</a></div>`;
      } else if (!aside) {
        badge = `<a class="tag in tap" href="/theater/mit?offen=${encodeURIComponent(x.probe_id)}#${anchor}">${t('home.badge_in')} \u25be</a>`;
      }
    } else if (x.frei && !aside && x.abgesagt?.[person.b]) {
      // set for it, and said they cannot come
      badge = `<span class="tag">${t('ens.row_no')}</span>`;
      extra = `<div class="home-extra sorry"><b>${t('ens.sorry_title')}</b><span>${t('ens.sorry_what')}</span>${
        vote(x, 'ja', t('ens.back'), 'linkish')}</div>`;
    } else if (x.frei && !aside && group.includes(person.b)) {
      if (opt.offen === x.probe_id) {
        badge = `<span class="tag in">${t('home.badge_in')}</span>`;
        extra = `<div class="home-extra">${vote(x, 'nein', t('ens.cannot'), 'quiet cannot')}<a class="small" href="/theater/mit#${anchor}">${t('ens.keep')}</a></div>`;
      } else badge = `<a class="tag in tap" href="/theater/mit?offen=${encodeURIComponent(x.probe_id)}#${anchor}">${t('home.badge_in')} \u25be</a>`;
    } else {
      // only "in it" - nothing for the director, who is in every one
      if (!aside && group.includes(person.b)) badge = `<span class="tag in">${t('home.badge_in')}</span>`;
      who = x.frei ? '' : group.map(nameOf).join(', ');
    }
    return `<div class="home-item probe" id="${anchor}"><div class="home-date"><a class="home-link" href="${dayLink(x.iso)}">${when}
        <span class="home-what"><b>${sign('probe')}${h(titleOf(x)).replace(/\+/g, '+<wbr>')}</b><span class="small muted">${
          t('date.clock', { from: h(own?.von || x.von || ''), to: h(own?.bis || x.bis || '') })}${x.ort ? ' \u00b7 ' + h(x.ort) : ''}</span>${
          x.inhalt ? `<span class="small">${h(x.inhalt)}</span>` : ''}${who ? `<span class="small muted">${h(who)}</span>` : ''}</span></a>
        ${badge}</div>${extra}</div>`;
  }).join('');
  const datesBox = `<section class="home-dates">
      <div class="home-row"><h2>${t('home.dates_title')}</h2>${shareLines.length
        ? `<a class="small wa" href="${h('https://wa.me/?text=' + encodeURIComponent(t('home.share_head') + '\n\n' + shareLines.join('\n')))}" target="_blank" rel="noopener">${t('home.share_wa')}</a>` : ''}<a class="small" href="/theater/mit/zeiten">${t('home.dates_all')}</a></div>
      ${rows ? `<div class="home-list">${rows}</div>` : `<p class="small muted">${t('home.dates_none')}</p>`}
    </section>`;

  return page({ title: who, nav: navMember(project, person), tabbar: memberTabbar(project, person), narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('mem.hello', { name: h(first) })}</h1>
    ${notice(m)}
    ${realSelf ? `<div class="notice foreign">${t('mem.for_other', { name: h(who) })}
      ${actionForm('/theater/mit', 'wechseln', { person: realSelf.id },
        '<button class="quiet mini">' +
        t('mem.back_to', { name: h(realSelf.name || realSelf.b) }) + '</button>')}
      </div>` : ''}
    ${infoBox}
    ${noticeBox}
    ${callBox}
    ${datesBox}
    ${project.druck_token ? `<p class="small muted">${t('mem.docs',
      { url: '/theater/druck/' + h(project.druck_token) })}</p>` : ''}
` });
}

/* ---------------------------------------------------------------------
   The part book for the screen, with a learning mode.

   One passage after another: the cue by somebody else, the directions,
   then the own lines. In learning mode the own lines are hidden and
   a button reveals them; the bar below steps to the next passage. What
   sits and what does not is remembered in the browser only.
   --------------------------------------------------------------------- */
function bookPage(project, person, passages, words, state = {}, today = '', comments = [], remind = null, filter = null) {
  const who = person.name || person.b;
  const nameOf = (b) => (project.personen || []).find(x => x.b === b)?.name || b;
  const others = (project.personen || []).filter(x => x.b !== person.b)
    .sort((a, b) => (a.name || a.b).localeCompare(b.name || b.b, L.locale));
  const adhocBox = others.length ? `<details class="box small" id="adhoc"${filter?.mit ? ' open' : ''}>
      <summary><b>${t('book.adhoc_title')}</b></summary>
      <p class="muted">${t('book.adhoc_what')}</p>
      <form method="get" action="/theater/mit/heft#heft-filter" class="adhoc">
        <div class="choices">${others.map(x => `<label class="inline choice"><input type="checkbox" name="mit" value="${h(x.b)}"${
          filter?.mit?.includes(x.b) ? ' checked' : ''}> ${h(x.name || x.b)}</label>`).join('')}</div>
        <button type="submit" class="mini">${h(t('book.adhoc_go'))}</button>
      </form>
    </details>` : '';
  const chunks = passages.flatMap(p => p.chunks);
  const fig = summaryOf(state, chunks, today);
  const line = (l) => l.dir
    ? `<p class="dir">${h(l.text)}</p>`
    : `<p class="say ctxline">${l.cont ? '' : `<b>${h(l.who)}:</b> `}${speechHtml(l.text)}</p>`;
  /* The private note "what do I want here?": a small icon after the
     last character of the chunk opens it. It belongs to the person
     alone and never appears anywhere else. */
  const noteButton = (key, note) => `<button type="button" class="notebtn${note ? ' has' : ''}" data-key="${h(key)}"
      title="${h(t('book.intent'))}" aria-label="${h(t('book.intent'))}">${icon('note')}</button>`;
  const noteBox = (key, note) => `<div class="notebox" data-key="${h(key)}" hidden>
      <label class="small">${t('book.intent')} <span class="muted">${t('book.intent_hint')}</span></label>
      <input type="text" maxlength="200" value="${h(note)}" placeholder="${h(t('book.intent_private'))}"></div>`;
  const card = (p) => {
    return `<section class="pass cmt${p.cut ? ' cut' : ''}" id="pass-${p.i}"${p.nr != null ? ` data-nr="${p.nr}"` : ''}>
      <div class="passhead small muted"><span class="pno">${h(t('book.entry_n', { n: p.i }))}</span>
        ${p.chapter ? h(p.chapter) : ''}${p.nr != null ? ' \u00b7 ' + t('book.cue_nr', { nr: p.nr }) : ''}
        ${p.role ? ' \u00b7 ' + h(p.role) : ''}</div>
      ${p.ctxBefore.length ? `<div class="ctxwrap"><button type="button" class="quiet mini ctx-more before">${h(t('book.more_before'))}</button>
        <div class="ctx before">${[...p.ctxBefore].reverse().map(l => `<div hidden>${line(l)}</div>`).join('')}</div></div>` : ''}
      ${p.cue ? `<p class="cue"><b>${h(p.cue.who)}:</b> ${h(p.cue.text)}</p>` : `<p class="cue muted">${t('book.no_cue')}</p>`}
      ${p.before.map(d => `<p class="dir">${h(d)}</p>`).join('')}
      <div class="mine">
        ${p.chunks.map(c => {
          const last = c.lines.map((l, i) => l.text ? i : -1).filter(i => i >= 0).pop();
          const note = state[c.key]?.a || '';
          return c.lines.map((l, i) => l.direction
            ? `<p class="dir">${h(l.direction)}</p>`
            : `<p class="say${l.cut ? ' cut' : ''}">${l.cont ? '' : `<b>${h(l.who)}:</b> `}${speechHtml(l.text)}${
                i === last ? noteButton(c.key, note) : ''}</p>`).join('') + noteBox(c.key, note);
        }).join('')}
      </div>
      ${p.after.map(d => `<p class="dir after">${h(d)}</p>`).join('')}
      ${p.ctxAfter.length ? `<div class="ctxwrap"><div class="ctx after">${p.ctxAfter.map(l => `<div hidden>${line(l)}</div>`).join('')}</div>
        <button type="button" class="quiet mini ctx-more after">${h(t('book.more_after'))}</button></div>` : ''}
    </section>`;
  };

  const data = {
    filter,
    today,
    state,
    token: project.druck_token || '',
    me: person.b,
    locale: L.locale,
    comments,
    push: remind ? { key: remind.key, zeit: remind.zeit || '19:00', zone: remind.zone || '',
                     endpoints: (remind.abos || []).map(a => a.endpoint) } : null,
    passages: passages.map(p => ({ i: p.i, chapter: p.chapter, nr: p.nr, ctxBefore: p.ctxBefore, ctxAfter: p.ctxAfter,
      chunks: p.chunks.map(c => ({ key: c.key, cue: c.cue, lines: c.lines, before: c.before, after: c.after,
                                   teil: c.teil, words: c.words })) })),
    t: {
      due: t('book.due'), fresh: t('book.fresh'), sitting: t('book.sitting'), steps: t('book.steps'),
      step: t('book.step'), step_short: t('book.step_short'), new_: t('book.new'), part: t('book.part'),
      progress: t('book.progress'), no_cue: t('book.no_cue'), own_before: t('book.own_before'),
      first_time: t('book.first_time'), next: t('book.next'), say_aloud: t('book.say_aloud'),
      hint: t('book.hint'), reveal: t('book.reveal'), intent: t('book.intent'), intent_hint: t('book.intent_hint'),
      again: t('book.again'), with_help: t('book.with_help'), knew: t('book.knew'),
      done_title: t('book.done_title'), done_text: t('book.done_text'), once_more: t('book.once_more'),
      nothing_hard: t('book.nothing_hard'), nothing_hard_what: t('book.nothing_hard_what'),
      nothing_learnt: t('book.nothing_learnt'), nothing_learnt_what: t('book.nothing_learnt_what'),
      back: t('book.back'), back_what: t('book.back_what'), applause_title: t('book.applause_title'),
      applause_text: t('book.applause_text'), continue_: t('book.continue'), tomorrow_: t('book.tomorrow'),
      c_new: t('kd.new'), c_text: t('kd.text'), c_question: t('kd.question'), c_save: t('kd.save'),
      c_cancel: t('kd.cancel'), c_comments: t('kd.comments'), c_answer: t('kd.answer'), c_del: t('kd.delete'),
      c_done: t('kd.done'), c_failed: t('kd.failed'), c_hint: t('book.dbl_hint'),
      intent_private: t('book.intent_private'), note_icon: icon('note'),
      entry_n: t('book.entry_n'), resume: t('book.resume'), resume_read: t('book.resume_read'),
      resume_restart: t('book.resume_restart'), resume_all: t('book.resume_all'),
      filter_probe: t('book.filter_probe'), filter_adhoc: t('book.filter_adhoc_short'), filter_all: t('book.filter_all_label'),
      more_before: t('book.more_before'), more_after: t('book.more_after'),
      remind_active: t('book.remind_active'), remind_elsewhere: t('book.remind_elsewhere'), remind_inactive: t('book.remind_inactive'),
      remind_unsupported: t('book.remind_unsupported'), remind_ios: t('book.remind_ios'), remind_denied: t('book.remind_denied'),
      remind_failed: t('book.remind_failed'), remind_sent: t('book.remind_sent'), remind_on: t('book.remind_on'), remind_off: t('book.remind_off'),
    },
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  return page({ title: t('book.title'), nav: navMember(project, person),
                tabbar: memberTabbar(project, person), narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('book.title_for', { name: h(who) })}</h1>
    <p class="small muted">${t('book.figures', { passages: passages.length, words })}</p>
    ${filter ? `<div class="notice" id="heft-filter">${filter.mit
        ? t('book.filter_adhoc', { who: filter.mit.map(b => h(nameOf(b))).join(', ') })
        : t('book.filter_note', { id: h(filter.id) })}
      <a href="/theater/mit/heft">${t('book.filter_all')}</a>${filter.id
        ? ` \u00b7 <a href="/theater/mit/plan/${encodeURIComponent(filter.id)}">${t('book.filter_back')}</a>` : ''}</div>` : ''}
    <div class="heft-modes">
      <button type="button" data-mode="lesen" class="on">${h(t('book.mode_read'))}</button>
      <button type="button" data-mode="lernen">${h(t('book.mode_learn'))}</button>
      <button type="button" data-mode="intensiv">${h(t('book.mode_hard'))} <span id="heft-hardcount">${fig.hard ? '(' + fig.hard + ')' : ''}</span></button>
      <button type="button" data-mode="wiederholen">${h(t('book.mode_review'))}</button>
    </div>
    ${remind ? `<details class="remind" id="heft-remind">
      <summary>${icon('bell')} ${h(t('book.remind'))} <span class="muted small" id="remind-state"></span></summary>
      <p class="small muted">${t('book.remind_what')}</p>
      <div class="row">
        <div><label for="remind-time">${h(t('book.remind_time'))}</label>
          <input type="time" id="remind-time" value="${h(remind.zeit || '19:00')}" step="900"></div>
        <div><button type="button" class="mini" id="remind-toggle" hidden>${h(t('book.remind_on'))}</button>
          <button type="button" class="quiet mini" id="remind-test" hidden>${h(t('book.remind_test'))}</button></div>
      </div>
      <p class="small muted" id="remind-note"></p>
    </details>` : ''}
    ${adhocBox}
    <div id="heft-lesen">
      <p class="small muted">${t('book.read_what')} ${t('book.dbl_hint')}</p>
      <div id="book">${passages.map(card).join('')}</div>
      ${passages.length ? '' : `<p class="muted">${t('book.none')}</p>`}
    </div>
    <div id="heft-lernen" hidden><p class="small muted">${t('book.learn_what')}</p></div>
    <div id="heft-intensiv" hidden><p class="small muted">${t('book.hard_what')}</p></div>
    <div id="heft-wiederholen" hidden><p class="small muted">${t('book.review_what')}</p></div>
    <script id="heft-data" type="application/json">${json}</script>
    <script src="/theater/heft.js?v=${HEFT_V}"></script>` });
}

/* ---------------------------------------------------------------------
   The whole play on the screen: every line, the own ones marked, the
   own name in the directions too; the bar hops between them, a double
   tap opens the comments. The rehearsal that begins at a line is noted.
   --------------------------------------------------------------------- */
/* A bracketed stretch inside a speech is a stage direction: italic. */
const speechHtml = s => h(s).replace(/\([^()]*\)/g, m => `<i class="dir">${m}</i>`);

function playPage(project, person, blocks, starts, comments) {
  const me = person.b;
  /* The own names in a direction, whole words only: the short name and
     every name the person speaks under - a role on the stage of the play
     within the play too - in any of its spellings ("MRS.CLACKETT",
     "Mrs Clackett", "MRS.C."): dots and spaces do not count, nor case. */
  const ownNames = new Set([me]);
  for (const b of blocks) if (b.kind === 'speech' && b.own) { if (b.who) ownNames.add(b.who); if (b.said) ownNames.add(b.said); }
  const pattern = [...ownNames].map(n => n.split(/[.\s]+/).filter(Boolean)
      .map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[.\\s]*') + (/\.$/.test(n) ? '\\.?' : ''))
    .filter(Boolean).sort((a, b) => b.length - a.length);
  const names = pattern.length ? new RegExp('(?<![\\p{L}\\p{N}])(?:' + pattern.join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null;
  const markName = (text) => {
    if (!names) return h(text);
    const parts = [];
    let i = 0;
    for (const m of text.matchAll(names)) {
      parts.push(h(text.slice(i, m.index)), `<mark class="me">${h(m[0])}</mark>`);
      i = m.index + m[0].length;
    }
    parts.push(h(text.slice(i)));
    return parts.join('');
  };
  const block = (b) => {
    if (b.kind === 'chapter') return b.act ? `<h2>${h(b.text)}</h2>` : `<h3>${h(b.text)}</h3>`;
    if (b.kind === 'dir') return `<p class="dir">${markName(b.text)}</p>`;
    const from = b.nr != null && starts[b.nr] ? `<div class="rehearsal-from small">${
      starts[b.nr].map(id => `<a class="chip" href="/theater/mit/plan/${encodeURIComponent(id)}">${h(t('play.rehearsal_from', { id: h(id) }))}</a>`).join('')}</div>` : '';
    return from + `<p class="say cmt${b.own ? ' mine' : ''}${b.cut ? ' cut' : ''}"${b.nr != null ? ` data-nr="${b.nr}"` : ''}>${
      b.cont ? '' : `<b>${h(b.who)}:</b> `}${speechHtml(b.text)}</p>`;
  };
  const own = blocks.filter(b => b.kind === 'speech' && b.own && !b.cont).length;
  const data = { token: project.druck_token || '', me, locale: L.locale, comments, play: true,
    t: { c_new: t('kd.new'), c_text: t('kd.text'), c_question: t('kd.question'), c_save: t('kd.save'),
         c_cancel: t('kd.cancel'), c_comments: t('kd.comments'), c_answer: t('kd.answer'), c_del: t('kd.delete'),
         c_failed: t('kd.failed'), prev_mine: t('kd.prev_mine'), next_mine: t('kd.next_mine') } };
  const json = JSON.stringify(data).replace(/</g, '\u003c');
  return page({ title: t('play.title'), nav: navMember(project, person), tabbar: memberTabbar(project, person), narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('play.title')}</h1>
    <p class="small muted">${t('play.what', { n: own })}
      <a href="/theater/mit/heft">${t('play.to_book')}</a></p>
    <div class="play" id="play">${blocks.map(block).join('')}</div>
    <div class="playbar" id="playbar">
      <button type="button" class="quiet" id="play-prev" title="${h(t('kd.prev_mine'))}">\u25c0 ${h(me)}</button>
      <span class="small muted" id="play-pos"></span>
      <button type="button" class="quiet" id="play-next" title="${h(t('kd.next_mine'))}">${h(me)} \u25b6</button>
    </div>
    <script id="play-data" type="application/json">${json}</script>
    <script src="/theater/heft.js?v=${HEFT_V}"></script>` });
}

/* ---------------------------------------------------------------------
   Settings for this device: language, light or dark, type size. Kept
   in cookies, so each phone and each computer has its own.
   --------------------------------------------------------------------- */
/* The app on this device, in the settings: a button that is always
   there (the banner can be dismissed), and does what this browser can -
   Chrome and Edge on any system ask themselves; Safari on the iPhone and
   on the Mac, and Firefox, need to be told the way. Installed already,
   it says so instead. */
const installBox = () => `<div class="installbox" id="installbox">
    <button type="button" id="set-install">${h(t('set.install'))}</button>
    <p class="small muted how" hidden></p>
    <p class="small done" hidden>${h(t('set.installed'))}</p>
  </div>
  <script>
  (function () {
    var box = document.getElementById('installbox'); if (!box) return;
    var btn = box.querySelector('#set-install'), how = box.querySelector('.how'), done = box.querySelector('.done');
    var installed = function () { btn.hidden = true; how.hidden = true; done.hidden = false; };
    if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) { installed(); return; }
    var deferred = null;
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; });
    window.addEventListener('appinstalled', installed);
    var ua = navigator.userAgent;
    var ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var android = /android/i.test(ua);
    var firefox = /firefox|fxios/i.test(ua);
    var macSafari = /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua) && !ios;
    btn.addEventListener('click', function () {
      if (deferred) {
        deferred.prompt();
        deferred.userChoice.then(function (c) { deferred = null;
          if (c && c.outcome === 'accepted') { installed(); document.dispatchEvent(new CustomEvent('app-installiert')); } });
        return;
      }
      how.textContent = ios ? ${JSON.stringify(t('pwa.ios'))}
        : android ? ${JSON.stringify(t('pwa.android'))}
        : macSafari ? ${JSON.stringify(t('set.install_mac'))}
        : firefox ? ${JSON.stringify(t('set.install_firefox'))}
        : ${JSON.stringify(t('set.install_desktop'))};
      how.hidden = false;
    });
  })();
  </script>`;

function settingsPage(current, back, m, who) {
  const radio = (name, value, label, checked) => `<label class="inline choice">
      <input type="radio" name="${name}" value="${h(value)}"${checked ? ' checked' : ''}> ${h(label)}</label>`;
  const directs = !!(ctx.directorProject || ctx.regieProject);
  const nav = who ? '' : directs ? navDirector(null) : '';
  const tabbar = who ? memberTabbar(who.project, who.person) : '';
  const folks = who ? (who.project.personen || []).filter(x => x.id !== who.person.id)
    .sort((a, b) => (a.name || a.b).localeCompare(b.name || b.b, L.locale)) : [];
  return page({ title: t('set.title'), nav, tabbar, narrow: true, body: `
    <p class="eyebrow">${t('set.eyebrow')}</p>
    <h1>${t('set.title')}</h1>
    ${notice(m)}
    ${installBox()}
    ${who && folks.length ? `<h2>${t('set.person')}</h2>
    <p class="small muted">${t('set.person_what', { name: h(who.person.name || who.person.b) })}</p>
    <form method="post" action="/theater/mit" class="inline">
      <input type="hidden" name="action" value="wechseln">
      <select name="person" style="max-width:16rem">
        ${folks.map(x => `<option value="${h(x.id)}">${h(x.name || x.b)}</option>`).join('')}
      </select>
      <button type="submit" class="quiet mini">${h(t('set.switch'))}</button>
    </form>` : ''}
    <h2>${t('set.device')}</h2>
    <p class="muted">${t('set.what')}</p>
    <form method="post" action="/theater/einstellungen" class="settings">
      <input type="hidden" name="back" value="${h(back)}">
      <label>${t('set.language')}</label>
      <div class="choices">
        ${radio('language', '', t('set.language_auto'), !current.language)}
        ${LANGUAGES.map(x => radio('language', x.code, x.name, current.language === x.code)).join('')}
      </div>
      <label>${t('set.theme')}</label>
      <div class="choices">
        ${radio('thema', 'hell', t('set.theme_light'), current.theme !== 'dunkel')}
        ${radio('thema', 'dunkel', t('set.theme_dark'), current.theme === 'dunkel')}
      </div>
      <label>${t('set.font')}</label>
      <div class="choices">
        ${radio('schrift', 'klein', t('set.font_small'), current.font === 'klein')}
        ${radio('schrift', 'normal', t('set.font_normal'), !current.font || current.font === 'normal')}
        ${radio('schrift', 'gross', t('set.font_large'), current.font === 'gross')}
        ${radio('schrift', 'sehrgross', t('set.font_xlarge'), current.font === 'sehrgross')}
      </div>
      <button type="submit">${t('common.save')}</button>
      <a class="btn quiet" href="${h(back)}">${t('common.back')}</a>
    </form>
    ${who || directs ? `<h2>${t('set.more')}</h2>
    <p class="morelinks">
      ${who ? `<a class="btn quiet" href="/theater/mit">${h(t('set.start'))}</a>` : ''}
      ${who ? `<a class="btn quiet" href="/theater/mit/kommentare">${h(t('navm.tab_notes'))}</a>` : ''}
      ${who?.project?.druck_token ? `<a class="btn quiet" href="/theater/druck/${h(who.project.druck_token)}">${h(t('navm.scripts'))}</a>` : ''}
      <a class="btn quiet" href="/theater/ueber">${h(t('about.title'))}</a>
      ${who ? `<a class="btn quiet" href="/theater/mit/abmelden">${h(t('nav.signout'))}</a>`
            : `<a class="btn quiet" href="/theater/abmelden">${h(t('nav.signout'))}</a>`}
    </p>
    ${who ? `<p class="small muted">${t('set.signout_what', { name: h(who.person.name || who.person.b) })}</p>` : ''}` : ''}` });
}

/* ---------------------------------------------------------------------
   Asking once before working as somebody else.

   In the member area a confirm() on the form is enough. Not here: the
   way in comes from a printed part book, as a plain link, and a link
   cannot ask. So a page asks.
   --------------------------------------------------------------------- */
function switchPage(project, current, target, backPath, goto) {
  const n = h(current.name || current.b), z = h(target.name || target.b);
  return page({ title: t('switch.title'), narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('switch.title')}</h1>
    <p>${t('switch.question', { current: n, target: z })}</p>
    <p class="small muted">${t('switch.what', { current: n, target: z })}</p>
    <form method="post" action="${h(backPath)}">
      <input type="hidden" name="goto" value="${h(goto)}">
      <button type="submit">${t('switch.yes', { target: z })}</button>
    </form>
    <p><a class="btn quiet" href="/theater/mit">${
      t('switch.no', { current: n })}</a></p>` });
}

/* ---------------------------------------------------------------------
   The bar in the printed document.

   A part book is a sheet of paper - but as long as it stands in the
   browser it is also a way back into the application. When printing, the
   bar disappears; it has no business in the booklet.
   --------------------------------------------------------------------- */
function backBar(printToken, personShort, hasPlan) {
  const zu = '/theater/druck/' + encodeURIComponent(printToken) +
             '/mit/' + encodeURIComponent(personShort || '');
  /* Styles of its own, because the document brings its own and knows
     nothing of the application's classes. When printing, the bar
     disappears - it has no business in the booklet.                  */
  return `<style>
  .backbar { display:flex; flex-wrap:wrap; gap:.6rem; align-items:center;
              margin:0 0 1.2rem; padding:.7rem .9rem; border:1px solid #d8d3cc;
              border-radius:.4rem; background:#f6f4f1;
              font:14px/1.5 -apple-system,"Segoe UI",Roboto,Arial,sans-serif }
  .backbar a { display:inline-block; padding:.3rem .7rem; border-radius:.3rem;
                border:1px solid #b3272d; color:#b3272d; text-decoration:none;
                font-weight:600 }
  .backbar a:hover, .backbar button:hover { background:#b3272d; color:#fff }
  .backbar button { font:inherit; font-weight:600; padding:.3rem .7rem; border-radius:.3rem;
                     border:1px solid #b3272d; color:#b3272d; background:#fff; cursor:pointer }
  .backbar .hint { color:#6b655c; font-size:.82rem }
  @media print { .backbar { display:none !important } }
  </style>
  <div class="backbar">
    ${personShort ? `<a href="${zu}?goto=zeiten">${h(t('bar.dates'))}</a>
    <a href="/theater/druck/${encodeURIComponent(printToken)}/gesamt?ich=${
      encodeURIComponent(personShort)}">${h(t('bar.full'))}</a>` : ''}
    <button type="button" id="barshare">${h(t('bar.share'))}</button>
    <span class="hint">${h(t('bar.hint'))} ${h(t('bar.share_hint'))}</span>
  </div>
  <script>
  /* The link of this document, to print it on a computer: the phone's
     share menu where there is one, else the clipboard. */
  (function () {
    var b = document.getElementById('barshare'); if (!b) return;
    b.addEventListener('click', function () {
      var url = location.href;
      if (navigator.share) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
      var done = function () { b.textContent = ${JSON.stringify(t('bar.copied'))}; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt('', url); });
      else prompt('', url);
    });
  })();
  </script>`;
}
function myDatesPage(project, person, result, m, opt = {}) {
  const showAll = !!opt.all;
  const directors = result.directors || [];
  const isDirector = directors.includes(person.b);
  const mine = (showAll || isDirector) ? result.rehearsals
             : result.rehearsals.filter(pr => pr.group.includes(person.b));

  /* Only the proposals still come through here as a table - the fixed
     ones became the week calendar below, and a rehearsal is never both
     at once (unresolved = the ones without a fixed date). */
  const row = (pr) => {
    const who = pr.group.filter(b => showAll || b !== person.b).map(b => {
      const x = (project.personen || []).find(y => y.b === b);
      return `<span class="chip" title="${h(x?.name || '')}">${h(b)}</span>`;
    }).join('') + directors.filter(b => !pr.group.includes(b) && (showAll || b !== person.b)).map(b =>
      `<span class="chip muted" title="${h(t('date.director'))}">${h(b)}</span>`).join('')
      || `<span class="small muted">${t('mdate.alone')}</span>`;

    /* Fixing a date is for those who are in the rehearsal, and for the
       director and the assistant. */
    const may = pr.group.includes(person.b) || !!opt.mayDirect;
    let date, button = '';
    if (pr.proposal) {
      date = `<span class="date">${h(L.weekday(pr.proposal.weekday))}, ${h(L.date(pr.proposal.date, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</span>
        <div class="small muted">${t('date.clock', { from: h(pr.proposal.from),
          to: h(pr.proposal.to) })} \u00b7 ${t('date.proposal')}</div>`;
      const was = (project.termine || []).find(x => x.probe_id === pr.id);
      button = may ? fixDialog('/theater/mit/termine', pr, project, directors,
        was?.ort || project.einstellungen?.ort || '', t('date.confirm'), 'mini fixbtn') : '';
    } else {
      date = `<span class="open">${t('date.none_yet')}</span>
        <div class="small muted">${whyNot(pr)}</div>`;
    }
    return `<tr>
      <td><a href="/theater/mit/plan/${encodeURIComponent(pr.id)}"><b>${h(pr.id)}</b></a>
        <div class="small muted">${t('common.minutes', { n: Math.round(pr.minutes) })}</div>
        ${historyLine(pr.history)}</td>
      <td>${showAll ? who : t('mdate.with', { who })}${optionalLine(pr.optional, pr.fixed ? [] : pr.proposal?.optional)}</td>
      <td>${date}${button}</td></tr>`;
  };

  const header = `<tr><th>${t('date.col_rehearsal')}</th><th>${
    showAll ? t('date.col_cast') : t('mdate.col_with')}</th>
    <th>${t('date.col_date')}</th></tr>`;
  const fixed = mine.filter(x => x.fixed);
  const unresolved = mine.filter(x => !x.fixed);

  /* The fixed dates as a week calendar: the title built the same way
     as the calendar feed (ics.mjs's titleFor) - the two ought to say
     the same thing about the same rehearsal. Clicking an event opens
     dateDialog's editor, but only for the director and the assistant;
     everybody else sees the same calendar without a way in, the same
     boundary the table drew with its own placeField/directorTools. */
  const icsTitle = (id, group) => {
    const inIt = isDirector || group.includes(person.b);
    const others = group.filter(b => b !== person.b);
    return inIt
      ? (others.length ? t('ics.with_me', { id, me: person.name || person.b, others: others.join(' + ') })
                       : t('ics.with_me_alone', { id, me: person.name || person.b }))
      : t('ics.without_me', { id, me: person.name || person.b, who: group.join(', ') });
  };
  const events = fixed.filter(pr => pr.proposal).map(pr => {
    const e = (project.termine || []).find(x => x.probe_id === pr.id) || {};
    return { id: pr.id, iso: pr.proposal.iso, from: pr.proposal.from, to: pr.proposal.to,
             place: e.ort || '', title: icsTitle(pr.id, pr.group) };
  });
  // free rehearsals: the director's own, apart from the plan
  const freeOnes = upcomingFree(project).filter(x => showAll || isDirector || (x.gruppe || []).includes(person.b));
  for (const x of freeOnes) {
    const own = !isDirector && x.zeiten?.[person.b];
    events.push({ id: x.probe_id, iso: x.iso, from: x.von, to: x.bis, place: x.ort || '',
                  title: freeTitle(project, x) +
                         (own ? ' (' + t('free.you', { me: person.name || person.b, von: own.von, bis: own.bis }) + ')' : '') });
  }
  const fixedCount = fixed.length + freeOnes.length;

  return page({ title: t('date.title'), nav: navMember(project, person), tabbar: memberTabbar(project, person), body: `
    <p class="eyebrow">${h(project.titel)}</p><h1>${showAll ? t('mdate.all') : t('mdate.title')}</h1>
    <p class="tabs"><a href="/theater/mit/termine"${showAll ? '' : ' class="on"'}>${t('mdate.mine')}</a>
      <a href="/theater/mit/termine?alle=1"${showAll ? ' class="on"' : ''}>${t('mdate.all')}</a>
      <a href="/theater/mit/heft#adhoc" class="btn quiet mini" style="margin-left:.5rem">${h(t('mdate.adhoc'))}</a></p>
    ${notice(m)}
    ${shareBox(opt.share)}
    ${showAll ? `<p class="small muted">${t('mdate.all_what')}</p>` : ''}
    ${!mine.length && !freeOnes.length ? `<p class="muted">${t('mdate.none')}</p>` : `
      <h2>${t('mdate.fixed')}${fixedCount ? ` (${fixedCount})` : ''}</h2>
      ${events.length ? `<p class="small muted">${t('mdate.fixed_place')}</p>
        ${weekCalendar(events, isoDate(new Date()), !!opt.mayDirect)}
        ${opt.mayDirect ? fixed.filter(pr => pr.proposal).map(pr =>
            dateDialog('/theater/mit/termine', pr, (project.termine || []).find(x => x.probe_id === pr.id) || {}, project)).join('') +
            freeOnes.map(x => freeDialog('/theater/mit/termine', x, project)).join('') : ''}`
        : `<p class="small muted">${t('mdate.nothing_fixed')}</p>`}
      <h2>${t('mdate.proposals')}${unresolved.length ? ` (${unresolved.length})` : ''}</h2>
      <p class="small muted">${t('mdate.proposal_what')}</p>
      ${unresolved.length
        ? `<table>${header}${unresolved.map(row).join('')}</table>`
        : `<p class="small muted">${t('mdate.all_arranged')}</p>`}`}
    ${opt.mayDirect ? historySection('/theater/mit/termine', project) : ''}
    ${datesScript()}` });
}

/* ---------- Termine ---------- */

function datesPage(p, result, m, share = null) {
  const directors = result.directors || [];
  const rows = result.rehearsals.map(pr => {
    const who = pr.group.map(b => {
      const x = (p.personen || []).find(y => y.b === b);
      return `<span class="chip" title="${h(x?.name || '')}">${h(b)}</span>`;
    }).join('') + directors.filter(b => !pr.group.includes(b)).map(b =>
      `<span class="chip muted" title="${h(t('date.director'))}">${h(b)}</span>`).join('');

    let date, button = '';
    if (pr.proposal && pr.fixed) {
      const e = (p.termine || []).find(x => x.probe_id === pr.id) || {};
      date = `<span class="date fixed">\u2713 ${h(L.weekday(pr.proposal.weekday))}, ${
          h(L.date(pr.proposal.date, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</span>
        <span class="small muted"><br>${t('date.clock', { from: h(pr.proposal.from),
          to: h(pr.proposal.to) })} \u00b7 ${t('date.fixed')}</span>
        ${placeField('/theater/termine', pr.id, e.ort)}`;
      button = directorTools('/theater/termine', pr, e, p);
    } else if (pr.proposal) {
      date = `<span class="date">${h(L.weekday(pr.proposal.weekday))}, ${h(L.date(pr.proposal.date, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</span>
        <span class="small muted"><br>${t('date.clock', { from: h(pr.proposal.from),
          to: h(pr.proposal.to) })}</span>`;
      const was = (p.termine || []).find(x => x.probe_id === pr.id);
      button = fixDialog('/theater/termine', pr, p, directors,
        was?.ort || p.einstellungen?.ort || '', t('date.fix'), 'small fixbtn');
    } else {
      date = `<span class="open">${t('date.none_possible')}</span>`;
    }

    const reason = pr.proposal ? '' : `<div class="small muted">${whyNot(pr)}</div>`;
    const alternatives = (!pr.fixed && pr.alternatives?.length)
      ? `<div class="small muted alts"><span>${t('date.also_short')}</span> ${pr.alternatives.map(x =>
          `<span class="chip muted">${h(L.weekday(x.weekday, 'short'))} ${
          h(L.date(x.date, { day: '2-digit', month: '2-digit' }))}</span>`).join('')}</div>` : '';

    return `<tr${pr.fixed ? ' class="isfixed"' : ''}>
      <td>${h(pr.id)}${historyLine(pr.history)}</td>
      <td>${who}<div class="small muted">${t('date.scenes_min', {
          scenes: (pr.scenes || []).length, min: Math.round(pr.minutes) })}</div>${
          optionalLine(pr.optional, pr.fixed ? [] : pr.proposal?.optional)}</td>
      <td title="${h(t('date.possible_n', { n: pr.possible.length }))}">${date}${reason}${alternatives}</td>
      <td>${button}</td>
    </tr>`;
  }).join('');

  const freeRows = upcomingFree(p).map(x => {
    const d = new Date(x.iso + 'T00:00:00Z');
    const title = freeTitle(p, x);
    return `<tr class="isfixed">
      <td>${h(title)}<div class="small muted">${t('free.no_scenes')}</div></td>
      <td class="small">${h(freeDetail(p, x))}</td>
      <td><span class="date fixed">✓ ${h(L.weekday(d.getUTCDay()))}, ${
          h(L.date(d, { day: '2-digit', month: '2-digit', year: 'numeric' }))}</span>
        <span class="small muted"><br>${t('date.clock', { from: h(x.von), to: h(x.bis) })} · ${t('date.fixed')}</span>
        ${placeField('/theater/termine', x.probe_id, x.ort)}</td>
      <td><div class="datetools">
        <button type="button" class="quiet mini" data-dialog="chg-${h(x.probe_id)}">${h(t('date.change'))}</button>
        ${actionForm('/theater/termine', 'nachricht', { rehearsal: x.probe_id },
          `<button class="quiet mini" type="submit">${h(t('date.whatsapp'))}</button>`, { newWindow: true })}
        ${actionForm('/theater/termine', 'loesen', { rehearsal: x.probe_id },
          `<button class="quiet mini" type="submit" data-confirm="${h(t('date.cancel_confirm', { id: title }))}">${h(t('date.cancel'))}</button>`)}
        ${freeDialog('/theater/termine', x, p)}
      </div></td>
    </tr>`;
  }).join('');

  const fixedCount = result.rehearsals.filter(x => x.fixed).length;
  return page({ title: t('date.title'), nav: navDirector(p), body: `
    <p class="eyebrow">${t('date.step')}</p><h1>${t('date.title_long')}</h1>
    ${notice(m)}
    ${shareBox(share)}
    <p class="muted">${t('date.until', { date: h(result.until
      ? L.date(result.until, { year: 'numeric', month: 'long', day: 'numeric' }) : '') })}</p>
    <p class="small muted">${t('date.what')}${fixedCount
      ? t('date.fixed_n', { n: fixedCount, m: result.rehearsals.length }) : ''}.</p>
    ${result.hint ? notice({ kind: 'error', ...result.hint }) : ''}
    ${result.rehearsals.length || freeRows
      ? `<table><tr><th>${t('date.col_rehearsal')}</th><th>${t('date.col_cast')}</th>
         <th>${t('date.col_date')}</th><th></th></tr>
         ${rows}${freeRows}</table>`
      : `<p>${t('date.no_plan')}</p>`}
    ${historySection('/theater/termine', p)}
    ${datesScript()}` });
}

/* ---------- Ensemble-Mitglied ---------- */

/* The member's page "Termine": one calendar for everything a day is.
   A day with a date (one per day, see dates.mjs oneDatePerDay) is dark
   green, framed red when I am in it; a day I gave time for is framed
   red; a day somebody else has time is orange, with their names; a day
   I said I cannot is grey, one the director struck hatched. Picking people
   above frames blue the days on which they all have an hour in common.
   A tap on a day opens two tabs: the date ("Probe" - the director and
   the assistant set it there, everybody else reads it) and the
   availability. A day with a date is settled - availability for it is
   no longer changed here. */
function myTimesPage(project, person, m, days, views, ics = '', opt = {}) {
  const v = project.verfuegbar?.[person.id] || {};
  const entered = v.tage || {};
  const me = person.name || person.b;
  const director = !!opt.mayDirect;
  const regieB = new Set((project.personen || []).filter(x => x.regie || x.nur_info).map(x => x.b));

  const monatsName = new Intl.DateTimeFormat(L.locale, { month: 'long' });
  const wochenName = new Intl.DateTimeFormat(L.locale, { weekday: 'short' });
  // 1 January 2024 was a Monday - a dependable starting point.
  const WOCHE = Array.from({ length: 7 },
    (_, k) => wochenName.format(new Date(Date.UTC(2024, 0, 1 + k))));

  const names = new Map((project.personen || []).map(x => [x.b, x.name || x.b]));
  // first names; the whole name where two people share the first one
  const firstOf = (n) => String(n).trim().split(/\s+/)[0] || String(n);
  const shared = {};
  for (const n of names.values()) shared[firstOf(n)] = (shared[firstOf(n)] || 0) + 1;
  const label = (b) => { const n = names.get(b) || b; return shared[firstOf(n)] > 1 ? n : firstOf(n); };

  const months = [];
  for (const tg of days) {
    const schl = tg.year + '-' + tg.month;
    let mm = months.find(x => x.schl === schl);
    if (!mm) {
      mm = { schl, days: [], title: monatsName.format(new Date(Date.UTC(tg.year, tg.month, 1))) + ' ' + tg.year };
      months.push(mm);
    }
    mm.days.push(tg);
  }
  const todayIso = isoDate(new Date());
  let startMonth = months.findIndex(mm => mm.days.some(d => d.iso >= todayIso));
  if (startMonth < 0) startMonth = Math.max(0, months.length - 1);
  const mondayIndex = wtag => (wtag + 6) % 7;      // So=0 -> 6

  const cell = (tg) => {
    const e = entered[tg.iso];
    const vw = views[tg.iso] || { windows: {} };
    const date = vw.date;
    const editable = !tg.outside && !date;
    const others = Object.keys(vw.windows || {}).filter(b => b !== person.b)
      .sort((a, c) => vw.windows[a][0] - vw.windows[c][0] || label(a).localeCompare(label(c)));
    const cls = ['day'];
    if (vw.past) cls.push('past');
    if (tg.iso === todayIso) cls.push('today');
    // a date set on a struck day is still a date
    if (date) cls.push('fixed', ...(date.withMe ? ['withme'] : []));
    else if (vw.blocked) cls.push('blocked');
    else if (e?.nein) cls.push('nein');
    else if (others.length) cls.push('others');
    // on a struck day my own time does not show either
    const mineShown = !date && !vw.blocked && e?.von;
    if (mineShown) cls.push('me');
    // a performance, read from the company's page: for everybody
    const show = vw.show;
    if (show) cls.push('auff');
    // set building and others in the house: a line each, the text in the tip and the day panel
    const house = vw.venue || [];
    const who = !date && others.length ? `<span class="who">${others.map((b, i) =>
      `<i${i >= 2 ? ' class="x"' : ''}>${h(label(b))}</i>`).join('')}${
      others.length > 2 ? `<i class="more">+${others.length - 2}</i>` : ''}</span>` : '';
    const tip = house.map(v => t('venue.' + v.art) + ': ' + [v.von && v.bis ? v.von + '–' + v.bis : v.von ? t('venue.from', { time: v.von }) : '', v.text]
        .filter(Boolean).join(' ') + ' \u00b7 ').join('') +
      (show ? t('show.title') + ' ' + show.von + (show.notiz ? ' ' + show.notiz : '') + (date || others.length ? ' \u00b7 ' : '') : '') +
      (date ? (date.ensemble ? t('ens.title') : t('free.title', { who: date.names })) + ' ' + date.von + '–' + date.bis
      : others.map(b => names.get(b) || b).join(', '));
    return `<td class="${cls.join(' ')}" data-iso="${tg.iso}" data-edit="${editable ? 1 : 0}"
        data-past="${vw.past ? 1 : 0}" data-outside="${tg.outside ? 1 : 0}"
        data-mine="${e?.von ? h(e.von + '-' + e.bis) : ''}"
        data-fenster="${h(JSON.stringify(vw.windows || {}))}" data-nein="${h((vw.nein || []).join(','))}"${
        show ? ` data-auff="${h(show.von + (show.notiz ? ' \u00b7 ' + show.notiz : ''))}"` : ''}${
        house.length ? ` data-haus="${h(JSON.stringify(house))}"` : ''} title="${h(tip)}">
      <span class="num">${tg.day}</span>
      ${show ? `<span class="auffz"><span class="fl">${t('show.title')} </span>${h(show.von)}</span>` : ''}
      ${house.map(v => `<span class="hausz ${h(v.art)}"><span class="fl">${t('venue.short_' + v.art)} </span>${h(v.von || '\u2022')}</span>`).join('')}
      ${date ? `<span class="fix"><span class="fl">${t('kd.rehearsal')} </span>${h(date.von)}</span>` : who}
      <span class="time">${mineShown ? h(e.von + '–' + e.bis) : ''}</span>
      ${editable ? `<input type="hidden" name="t_${tg.iso}" value="${e?.von ? '1' : ''}">
      <input type="hidden" name="n_${tg.iso}" value="${e?.nein ? '1' : ''}">
      <input type="hidden" name="v_${tg.iso}" value="${h(e?.von || '')}">
      <input type="hidden" name="b_${tg.iso}" value="${h(e?.bis || '')}">
      ${director ? `<input type="hidden" name="g_${tg.iso}" value="${vw.blocked ? '1' : ''}">` : ''}` : ''}
    </td>`;
  };

  const monthTable = (mm, i) => {
    const cells = [];
    const firstColumn = mondayIndex(mm.days[0].weekday);
    for (let k = 0; k < firstColumn; k++) cells.push('<td class="empty"></td>');
    mm.days.forEach(tg => cells.push(cell(tg)));
    while (cells.length % 7) cells.push('<td class="empty"></td>');
    const rows = [];
    for (let k = 0; k < cells.length; k += 7)
      rows.push('<tr>' + cells.slice(k, k + 7).join('') + '</tr>');
    return `<div class="month" data-nr="${i}"${i === startMonth ? '' : ' hidden'}>
      <table class="cal">
        <tr>${WOCHE.map(w => `<th>${h(w)}</th>`).join('')}</tr>
        ${rows.join('')}
      </table></div>`;
  };

  const count = Object.values(entered).filter(x => x && x.von).length;
  const shortDate = new Intl.DateTimeFormat(L.locale, { day: '2-digit', month: '2-digit' });
  const myDays = Object.entries(entered).filter(([iso, z]) => z?.von && iso >= todayIso).sort()
    .map(([iso, z]) => {
      const d = new Date(iso + 'T00:00:00');
      return { iso, text: WOCHE[mondayIndex(d.getDay())] + ' ' + shortDate.format(d) + ' ' + z.von + '–' + z.bis };
    });
  const preset = Object.values(entered).find(z => z?.von) || { von: '19:00', bis: '22:00' };
  const js = (schluessel, werte) => JSON.stringify(t(schluessel, werte));
  const ensemble = (project.personen || []).filter(x => !regieB.has(x.b)).map(x => x.b);
  const dates = {};
  for (const [iso, x] of Object.entries(views)) if (x.date) dates[iso] = { ...x.date, message: opt.messages?.[iso] || '' };
  const legend = [['fixed withme', 'my.lg_fixed_me'], ['fixed', 'my.lg_fixed'], ['me', 'my.lg_mine'],
    ['others', 'my.lg_others'], ['nein', 'my.lg_nein'], ['blocked', 'my.legend_blocked'], ['allfree', 'my.lg_allfree'],
    ...(project.auffuehrungen?.liste?.length ? [['auff', 'show.legend']] : []),
    ...VENUE_KINDS.filter(art => (project.theatertermine || []).some(x => x?.art === art)).map(art => [art, 'venue.' + art])];

  return page({ title: t('my.title'), nav: navMember(project, person), tabbar: memberTabbar(project, person), body: `
    <p class="eyebrow">${h(project.titel)}</p>
    <h1>${t('my.title')}</h1>
    ${notice(m)}

    ${person.regie ? `<div class="notice">${t('my.director_note')}</div>` : onlyInformed(person) ? `<div class="notice">${t('my.info_note')}</div>` : count ? '' : `<p class="muted">${t('my.nothing')}</p>`}

    <form method="post" action="/theater/mit/zeiten" id="formular">
      <div class="pref small" id="zeitfenster">
        <b>${t('my.pref_title')}</b>
        <label class="inline">${t('my.from')} <input type="time" id="pref-von" step="900" value="${h(preset.von)}"></label>
        <label class="inline">${t('my.to')} <input type="time" id="pref-bis" step="900" value="${h(preset.bis)}"></label>
      </div>
      ${ensemble.length ? `<div class="zeigen small" id="zeigen">
        <b>${t('my.show_from')}</b>
        <span class="zeigen-chips">${ensemble.map(b => `<button type="button" class="chipbtn" data-b="${h(b)}"
          aria-pressed="false" title="${h(names.get(b) || b)}">${h(b === person.b ? me : label(b))}</button>`).join('')}</span>
        <span class="muted" id="zeigen-hint" hidden>${t('my.show_hint')}</span>
      </div>` : ''}
      <div class="calhead">
        <button type="button" id="zurueck" class="quiet mini">&lsaquo;</button>
        <b id="monatsname">${h(months[startMonth]?.title || '')}</b>
        <button type="button" id="vor" class="quiet mini">&rsaquo;</button>
        <span class="small muted" id="zaehler">${h(t('my.evenings_n', { n: count }))}</span>
      </div>

      ${months.map(monthTable).join('')}
      <div class="legend calegend small">
        ${legend.map(([cls, key]) => `<div><span class="dot ${cls}"></span> <span>${t(key, { name: h(me) })}</span></div>`).join('')}
      </div>
      <div id="schleier" class="overlay" hidden><div id="tafel" class="box"></div></div>

      <button type="submit" id="speichern">${t('my.save')}</button>
      <span class="small muted" id="autosave">${t('my.only_after')}</span>
    </form>

    ${myDays.length ? `<details class="box small" style="margin-top:1.2rem">
      <summary><b>${myDays.length === 1 ? t('my.holds_1') : t('my.holds', { n: myDays.length })}</b></summary>
      <div class="muted" style="margin-top:.4rem; line-height:1.9">
        ${myDays.map(x => `<span class="chip" data-iso="${x.iso}">${h(x.text)}</span>`).join('')}
      </div>
      ${v.stand ? `<p class="muted" style="margin:.6rem 0 0">${
        t('my.last_saved', { when: h(L.date(v.stand)) })}</p>` : ''}
    </details>` : ''}

    <details class="box small" id="kalender-quellen" data-worte="${h(JSON.stringify({
      remove: t('my.source_remove'), none: t('my.source_none'), unreachable: t('my.source_unreachable'),
      n_events: t('my.source_n', { n: '#' }), day_title: t('my.day_title'), day_free: t('my.day_free'), allday: t('my.allday'),
      bad_url: t('my.bad_url'), bad_file: t('my.bad_file'), day_full: t('my.day_full'),
      pin: t('my.pin'), pin_repeat: t('my.pin_repeat'), pin_ok: t('my.pin_ok'), pin_set_title: t('my.pin_set_title'),
      pin_set_what: t('my.pin_set_what'), pin_enter: t('my.pin_enter'), pin_unlock: t('my.pin_unlock'), pin_wrong: t('my.pin_wrong'),
      pin_lock: t('my.pin_lock'), pin_mismatch: t('my.pin_mismatch'), pin_format: t('my.pin_format'),
      pin_forget: t('my.pin_forget'), pin_forget_what: t('my.pin_forget_what'), pin_forget_confirm: t('my.pin_forget_confirm'),
      local_only: t('my.source_local') }))}"
      data-person="${h(person.id)}">
      <summary><b>${t('my.sources_title')}</b></summary>
      <p class="muted">${t('my.sources_what')}</p>
      <div class="pin"></div>
      <div class="quellen"></div>
      <div class="hinzu">
        <div class="row">
          <div><label for="quelle-name">${t('my.source_name')}</label><input type="text" id="quelle-name" maxlength="40"></div>
          <div style="flex:2"><label for="quelle-url">${t('my.source_url')}</label><input type="url" id="quelle-url" placeholder="https://…/basic.ics"></div>
          <div><button type="button" class="quiet" id="quelle-add" style="margin-top:0">${h(t('my.source_add'))}</button></div>
        </div>
        <p style="margin:.6rem 0 0"><label class="btn quiet mini" style="cursor:pointer">${h(t('my.source_file'))}
          <input type="file" id="quelle-file" accept=".ics,text/calendar" hidden></label></p>
      </div>
    </details>
    ${ics ? `<div class="box small">
      <b>${t('my.ics_title')}</b>
      <p class="muted">${t('my.ics_what')}</p>
      ${copyLink(ics)}
    </div>` : ''}
    <script type="module" src="/theater/kalender.js?v=${KAL_V}"></script>

    <script>
    (function () {
      var months = [].slice.call(document.querySelectorAll('.month'));
      var names = ${JSON.stringify(Object.fromEntries(names)).replace(/</g, '\\u003c')};
      var DATES = ${JSON.stringify(dates).replace(/</g, '\\u003c')};
      var ENSEMBLE = ${JSON.stringify(ensemble).replace(/</g, '\\u003c')};
      var ME = ${JSON.stringify(person.b)}, MYNAME = ${JSON.stringify(me).replace(/</g, '\\u003c')};
      var preset = ${JSON.stringify(preset)};
      var personId = ${JSON.stringify(person.id)}, projectId = ${JSON.stringify(project.id)};
      try { var zf = JSON.parse(localStorage.getItem('zeitfenster:' + personId) || 'null'); if (zf && zf.von && zf.bis) { preset = zf;
        document.getElementById('pref-von').value = zf.von; document.getElementById('pref-bis').value = zf.bis; } } catch (e) {}
      [].forEach.call(document.querySelectorAll('#zeitfenster input'), function (inp) {
        inp.addEventListener('change', function () {
          var a = document.getElementById('pref-von').value, b = document.getElementById('pref-bis').value;
          if (a && b && b > a) { preset = { von: a, bis: b }; try { localStorage.setItem('zeitfenster:' + personId, JSON.stringify(preset)); } catch (e) {}
            document.dispatchEvent(new CustomEvent('zeitfenster-geaendert')); }
        });
      });
      var place = ${JSON.stringify(L.locale)};
      var regie = ${director ? 'true' : 'false'};
      var ortStandard = ${JSON.stringify(project.einstellungen?.ort || '').replace(/</g, '\\u003c')};
      var W = { evenings: ${js('my.evenings_n', { n: '#' })},
                blocked: ${js('my.blocked')}, block: ${js('my.block')}, unblock: ${js('my.unblock')},
                zeit: ${js('my.free_then')}, bars_common: ${js('my.bars_common')}, bars_none: ${js('my.bars_none')},
                von: ${js('my.from')}, bis: ${js('my.to')},
                ja: ${js('my.can')}, nein: ${js('my.cannot')}, offen: ${js('my.open')},
                falsch: ${js('my.time_wrong')},
                autosave: ${js('my.autosave')}, saving: ${js('my.saving')},
                saved: ${js('my.saved', { when: '#' })}, save_failed: ${js('my.save_failed')},
                tab_probe: ${js('my.tab_probe')}, tab_avail: ${js('my.tab_avail')},
                locked: ${js('my.locked')}, past: ${js('my.past_day')}, outside: ${js('my.outside')},
                frei_title: ${js('free.panel_title')}, frei_nobody: ${js('free.nobody')}, frei_pick: ${js('free.pick')},
                frei_leer: ${js('free.said_nothing')}, frei_all: ${js('free.all')}, frei_all_go: ${js('free.all_go')}, frei_discard: ${js('free.discard_confirm')}, show: ${js('show.title')},
                haus_buehne: ${js('venue.buehne')}, haus_sonstiges: ${js('venue.sonstiges')}, haus_ab: ${JSON.stringify(t('venue.from', { time: '{time}' }))},
                ens_count: ${js('ens.count')}, ens_row_no: ${js('ens.row_no')}, ens_row_open: ${js('ens.row_open')},
                ens_cannot: ${js('ens.cannot')}, ens_back: ${js('ens.back')}, ens_sorry: ${js('ens.sorry_short')},
                frei_name: ${js('free.title', { who: '#' })}, frei_what: ${js('free.what_label')},
                ens_title: ${js('ens.title')}, ens_kind: ${js('ens.kind')}, ens_pick: ${js('ens.kind_pick')},
                ens_all: ${js('ens.kind_all')}, ens_what: ${js('ens.kind_what')}, ens_go: ${js('ens.go')},
                frei_what_line: ${js('free.what_line', { text: '#' })}, frei_blocked: ${js('free.blocked_confirm')},
                ort: ${js('fix.place')}, save: ${js('free.save')}, go: ${js('free.go')},
                whatsapp: ${js('date.whatsapp')}, cancel: ${js('date.cancel')},
                cancel_confirm: ${js('date.cancel_confirm', { id: '#' })}, failed: ${js('my.fix_failed')},
                sits: ${js('hist.sits')}, note: ${js('hist.note')}, keep: ${js('common.save')},
                nobody: ${js('my.nobody')},
                unsaved_new: ${js('my.bars_unsaved_new')}, unsaved_changed: ${js('my.bars_unsaved_changed')},
                bars_no: ${js('my.bars_no')}, bars_unknown: ${js('my.bars_unknown')}, no_entry: ${js('my.no_entry')} };
      var current = ${startMonth};

      var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
      var mins = function (hm) { return hm ? Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)) : null; };
      var hm = function (m) { return (m < 600 ? '0' : '') + Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60); };
      var fenster = function (td) { try { return JSON.parse(td.dataset.fenster || '{}'); } catch (x) { return {}; } };

      function zeigeMonat(i) {
        current = Math.max(0, Math.min(months.length - 1, i));
        months.forEach(function (mm, k) { mm.hidden = k !== current; });
        document.getElementById('monatsname').textContent =
          ${JSON.stringify(months.map(x => x.title))}[current];
        document.getElementById('zurueck').disabled = current === 0;
        document.getElementById('vor').disabled = current === months.length - 1;
      }
      document.getElementById('zurueck').onclick = function () { zeigeMonat(current - 1); };
      document.getElementById('vor').onclick = function () { zeigeMonat(current + 1); };
      zeigeMonat(current);

      function zaehle() {
        var n = document.querySelectorAll('.month td.me').length;
        document.getElementById('zaehler').textContent = W.evenings.replace('#', n);
      }
      /* Every entry goes to the server at once; the button stays for
         browsers without script. */
      var formular = document.getElementById('formular'), stand = document.getElementById('autosave');
      document.getElementById('speichern').hidden = true;
      stand.textContent = W.autosave;
      function speichere() {
        stand.textContent = W.saving;
        var body = new URLSearchParams(new FormData(formular)).toString();
        return fetch(formular.action, { method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: body })
          .then(function (r) {
            stand.textContent = r.ok ? W.saved.replace('#', new Date().toLocaleTimeString(place, { hour: '2-digit', minute: '2-digit' })) : W.save_failed;
          }).catch(function () { stand.textContent = W.save_failed; });
      }

      /* "Show availability of": the days on which all the chosen people
         have at least an hour in common are framed blue. Remembered on
         the device. */
      var STORE = 'zeigen:' + projectId;
      var chosen = []; try { chosen = JSON.parse(localStorage.getItem(STORE) || '[]') || []; } catch (e) { chosen = []; }
      var chips = [].slice.call(document.querySelectorAll('#zeigen .chipbtn'));
      chosen = chosen.filter(function (b) { return chips.some(function (c) { return c.dataset.b === b; }); });
      function ring() {
        chips.forEach(function (c) { var on = chosen.indexOf(c.dataset.b) >= 0; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        var hint = document.getElementById('zeigen-hint'); if (hint) hint.hidden = !chosen.length;
        [].forEach.call(document.querySelectorAll('.month td.day'), function (td) {
          var ok = false;
          if (chosen.length) {
            var f = fenster(td), lo = 0, hi = 24 * 60;
            ok = chosen.every(function (b) { if (!f[b]) return false; lo = Math.max(lo, f[b][0]); hi = Math.min(hi, f[b][1]); return true; }) && hi - lo >= 60;
          }
          td.classList.toggle('allfree', ok);
        });
      }
      chips.forEach(function (c) {
        c.addEventListener('click', function () {
          var i = chosen.indexOf(c.dataset.b);
          if (i >= 0) chosen.splice(i, 1); else chosen.push(c.dataset.b);
          try { localStorage.setItem(STORE, JSON.stringify(chosen)); } catch (e) {}
          ring();
        });
      });
      ring();

      function liste(list) {
        return list.length ? list.map(function (b) { return esc(names[b] || b); }).join(', ') : '—';
      }
      var tafel = document.getElementById('tafel');
      var schleier = document.getElementById('schleier');
      /* A rehearsal being set or changed in the panel is not thrown away by
         a click beside it or Escape without asking. */
      var probeDirty = false;
      tafel.addEventListener('input', function (e) { if (e.target.closest('#pane-probe')) probeDirty = true; });
      tafel.addEventListener('change', function (e) { if (e.target.closest('#pane-probe')) probeDirty = true; });
      var zu = function () {
        if (schleier.hidden) return;
        if (probeDirty && !confirm(W.frei_discard)) return;
        schleier.hidden = true;
      };
      schleier.addEventListener('click', function (e) { if (e.target === schleier) zu(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') zu(); });
      var post = function (data) {
        return fetch('/theater/mit/termine', { method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data).toString() });
      };
      // after saving: the same month again, the day open only when asked (rating goes on there)
      var back = function (iso, open) { location.href = '/theater/mit/zeiten?tag=' + encodeURIComponent(iso) + (open ? '' : '&zu=1'); };

      function oeffne(td, tab) {
        var iso = td.dataset.iso;
        var d = new Date(iso + 'T00:00:00');
        var D = DATES[iso] || null;
        var past = td.dataset.past === '1', outside = td.dataset.outside === '1', edit = td.dataset.edit === '1';
        var blocked = td.classList.contains('blocked');
        var withProbe = !!D || (regie && !outside);
        var f = fenster(td);
        var others = Object.keys(f).filter(function (b) { return b !== ME; })
          .sort(function (a, b) { return f[a][0] - f[b][0]; });
        // everybody else is listed too: who cannot that day, and who gave nothing
        var nein = (td.dataset.nein || '').split(',').filter(function (b) { return b && b !== ME; });
        var leer = ENSEMBLE.filter(function (b) { return b !== ME && !f[b] && nein.indexOf(b) < 0; });
        var vI = td.querySelector('input[name^="v_"]'), bI = td.querySelector('input[name^="b_"]');
        var tI = td.querySelector('input[name^="t_"]'), nI = td.querySelector('input[name^="n_"]');
        var gI = td.querySelector('input[name^="g_"]');
        var pv = document.getElementById('pref-von'), pb = document.getElementById('pref-bis');
        if (pv && pb && pv.value && pb.value) preset = { von: pv.value, bis: pb.value };
        var mine = (td.dataset.mine || '').split('-');
        var struck = !!(nI && nI.value === '1');
        var von0 = vI ? (vI.value || (struck ? '' : preset.von)) : (mine[0] || '');
        var bis0 = bI ? (bI.value || (struck ? '' : preset.bis)) : (mine[1] || '');
        var why = past ? W.past : D ? W.locked : outside ? W.outside : '';
        schleier.hidden = false; probeDirty = false;
        tafel.innerHTML =
          '<b>' + d.toLocaleDateString(place, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) + '</b>' +
          (td.dataset.auff ? '<div class="auff-zeile">' + esc(W.show) + ' ' + esc(td.dataset.auff) + '</div>' : '') +
          JSON.parse(td.dataset.haus || '[]').map(function (v) {
            return '<div class="haus-zeile ' + esc(v.art) + '"><b>' + esc(W['haus_' + v.art]) + '</b> ' +
              esc(v.von && v.bis ? v.von + '\u2013' + v.bis : v.von ? W.haus_ab.replace('{time}', v.von) : '') + ' ' + esc(v.text) + '</div>';
          }).join('') +
          (withProbe ? '<div class="tafeltabs" role="tablist">' +
            '<button type="button" role="tab" data-tab="probe">' + esc(W.tab_probe) + '</button>' +
            '<button type="button" role="tab" data-tab="zeit">' + esc(W.tab_avail) + '</button></div>' : '') +
          '<div id="pane-probe" hidden></div>' +
          '<div id="pane-zeit">' +
            '<div id="tafel-ics" class="small" style="margin:.4rem 0" hidden></div>' +
            (blocked ? '<div class="notice error small" style="margin:.5rem 0">' + esc(W.blocked) + '</div>' : '') +
            (why ? '<div class="notice small" style="margin:.5rem 0">' + esc(why) + '</div>' : '') +
            '<div class="small muted" style="margin:.5rem 0">' + esc(W.zeit) + (others.length ? liste(others) : esc(W.nobody)) +
              (leer.length ? '<br>' + esc(W.no_entry) + liste(leer) : '') + '</div>' +
            '<div id="tafel-balken" class="balken small"></div>' +
            '<div class="row">' +
              '<div><label for="tv">' + esc(W.von) + '</label><input type="time" id="tv" step="900" value="' + esc(von0) + '"' + (edit ? '' : ' disabled') + '></div>' +
              '<div><label for="tb">' + esc(W.bis) + '</label><input type="time" id="tb" step="900" value="' + esc(bis0) + '"' + (edit ? '' : ' disabled') + '></div>' +
            '</div>' +
            (edit ? '<button type="button" id="jat">' + esc(W.ja) + '</button> ' +
              '<button type="button" id="neint" class="quiet">' + esc(W.nein) + '</button> ' +
              '<button type="button" id="offen" class="quiet">' + esc(W.offen) + '</button>' +
              (regie && gI ? ' <button type="button" id="sperrt" class="quiet">' + esc(blocked ? W.unblock : W.block) + '</button>' : '') : '') +
          '</div>';

        var tabs = [].slice.call(tafel.querySelectorAll('.tafeltabs button'));
        var zeige = function (name) {
          tabs.forEach(function (b) { var on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
          document.getElementById('pane-probe').hidden = name !== 'probe';
          document.getElementById('pane-zeit').hidden = name !== 'zeit';
        };
        tabs.forEach(function (b) { b.onclick = function () { zeige(b.dataset.tab); }; });

        document.dispatchEvent(new CustomEvent('tag-geoeffnet', { detail: iso }));

        /* The bars: everybody who has time that day on one axis, my
           own window across them, what is common to all above. */
        (function () {
          var box = document.getElementById('tafel-balken');
          if (!others.length && !nein.length && !leer.length) { box.hidden = true; return; }
          var draw = function () {
            var a = mins(document.getElementById('tv').value), b = mins(document.getElementById('tb').value);
            var own = a != null && b != null && b > a ? [a, b] : null;
            /* Solid only for what is saved: the fields start with the
               preferred window, and a bar for that would read as an
               entry that is not there. */
            var saved = tI ? (tI.value === '1' ? [vI.value, bI.value] : null) : (mine[0] ? mine : null);
            var state = !own ? '' : !saved ? 'neu'
              : (saved[0] === document.getElementById('tv').value && saved[1] === document.getElementById('tb').value ? '' : 'anders');
            var lo = 24 * 60, hi = 0;
            others.forEach(function (p) { lo = Math.min(lo, f[p][0]); hi = Math.max(hi, f[p][1]); });
            if (own) { lo = Math.min(lo, own[0]); hi = Math.max(hi, own[1]); }
            if (lo >= hi) { lo = 17 * 60; hi = 23 * 60; }
            lo = Math.floor(lo / 60) * 60; hi = Math.ceil(hi / 60) * 60; if (hi - lo < 120) hi = lo + 120;
            var pos = function (m) { return ((m - lo) / (hi - lo) * 100).toFixed(2) + '%'; };
            var wid = function (x, y) { return ((y - x) / (hi - lo) * 100).toFixed(2) + '%'; };
            var cFrom = own ? own[0] : 0, cTo = own ? own[1] : 24 * 60;
            others.forEach(function (p) { cFrom = Math.max(cFrom, f[p][0]); cTo = Math.min(cTo, f[p][1]); });
            var ticks = ''; for (var h = lo; h <= hi; h += 60) ticks += '<i style="left:' + pos(h) + '">' + (h / 60) + '</i>';
            var row = function (lbl, w, cls, note) {
              return '<div class="zeile"><span class="wer' + (cls ? ' ' + cls : '') + '">' + lbl + '</span><span class="spur">' +
                (own ? '<em class="ich" style="left:' + pos(own[0]) + ';width:' + wid(own[0], own[1]) + '"></em>' : '') +
                (w ? '<b class="' + (cls || '') + '" style="left:' + pos(w[0]) + ';width:' + wid(w[0], w[1]) + '"></b>' : '') +
                '</span><span class="wann' + (note ? ' leer' : '') + '">' + (w ? hm(w[0]) + '–' + (w[1] >= 1440 ? '24:00' : hm(w[1])) : esc(note || '')) + '</span></div>';
            };
            box.innerHTML = '<div class="zeile achse"><span class="wer"></span><span class="spur">' + ticks + '</span><span class="wann"></span></div>' +
              others.map(function (p) { return row(esc(names[p] || p), f[p], 'noetig'); }).join('') +
              nein.map(function (p) { return row(esc(names[p] || p), null, 'nein', W.bars_no); }).join('') +
              leer.map(function (p) { return row(esc(names[p] || p), null, 'leer', W.bars_unknown); }).join('') +
              (own ? row(esc(MYNAME), own, 'selbst' + (state ? ' vorschau' : '')) : '') +
              (own && state ? '<div class="vorschau-hinweis">' + esc((state === 'neu' ? W.unsaved_new : W.unsaved_changed).replace('{name}', MYNAME)) + '</div>' : '') +
              (!others.length ? '' : '<div class="gemeinsam">' + (cTo - cFrom >= 30
                ? esc(W.bars_common.replace('{von}', hm(cFrom)).replace('{bis}', cTo >= 1440 ? '24:00' : hm(cTo)))
                : esc(W.bars_none)) + '</div>');
          };
          draw();
          ['tv', 'tb'].forEach(function (id) { document.getElementById(id).addEventListener('input', draw); });
        })();

        /* The tab "Probe": read for everybody, set and changed by the
           director and the assistant on a day that is not over. */
        (function () {
          var pane = document.getElementById('pane-probe');
          if (!withProbe) return;
          var head = D ? '<p style="margin:.6rem 0 .4rem;overflow-wrap:anywhere"><b>' + esc(D.ensemble ? W.ens_title : W.frei_name.replace('#', D.names)) + '</b><br><span class="small muted">' +
            esc(D.von + '–' + D.bis) + (D.ort ? ' · ' + esc(D.ort) : '') + '</span></p>' : '';
          // an ensemble rehearsal: who comes, who does not, who has not answered
          // - one row a person, like the people of any rehearsal
          if (D && D.ensemble && D.antworten) head += '<p class="small muted" style="margin:.2rem 0">' +
            esc(W.ens_count.replace('{ja}', D.count.ja).replace('{nein}', D.count.nein).replace('{offen}', D.count.offen)) + '</p>' +
            '<table class="probe-ro ens">' + D.antworten.map(function (r) {
              return '<tr class="' + (r.a || 'offen') + (r.b === ME ? ' me' : '') + '"><td>' + esc(r.name) + '</td><td class="t">' +
                esc(r.a === 'ja' ? D.von + '–' + D.bis : r.a === 'nein' ? W.ens_row_no : W.ens_row_open) + '</td></tr>';
            }).join('') + '</table>' +
            // one's own answer, changed here until the day is over
            (D.asked && !D.past && D.id ? '<div class="ens-mine">' + (D.antwort === 'nein'
              ? '<span>' + esc(W.ens_sorry) + '</span> <button type="button" class="mini quiet" data-antwort="ja">' + esc(W.ens_back) + '</button>'
              : '<button type="button" class="mini quiet" data-antwort="nein">' + esc(W.ens_cannot) + '</button>') + '</div>' : '');
          var meine = function () {
            [].forEach.call(pane.querySelectorAll('.ens-mine button'), function (b) {
              b.onclick = function () {
                fetch('/theater/mit', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/x-www-form-urlencoded' },
                  body: new URLSearchParams({ action: 'abstimmen', probe: D.id, antwort: b.dataset.antwort }).toString() })
                  .then(function (r) { if (r.ok) back(iso, true); else alert(W.failed); }).catch(function () { alert(W.failed); });
              };
            });
          };
          var what = D && D.inhalt ? '<div class="frei-inhalt small">' + esc(W.frei_what_line.replace('#', D.inhalt)) + '</div>' : '';
          if (!regie || past) {
            pane.innerHTML = head +
              (D.ensemble && D.antworten ? '' : '<table class="probe-ro">' + D.rows.map(function (r) {
                return '<tr' + (r.b === ME ? ' class="me"' : '') + '><td>' + esc(r.name) + '</td><td class="t">' + esc(r.von + '–' + r.bis) + '</td></tr>';
              }).join('') + '</table>') + what +
              (regie && past && D.history.length ? D.history.map(function (x) {
                return '<div class="row rate" data-id="' + esc(x.id) + '" style="margin-top:.6rem">' +
                  '<label class="inline">' + esc(W.sits) + ' <input type="number" class="r-sitzt" min="0" max="100" step="5" value="' + (x.sitzt == null ? '' : x.sitzt) + '" style="width:4.5rem"> %</label>' +
                  '<input type="text" class="r-notiz" maxlength="200" placeholder="' + esc(W.note) + '" value="' + esc(x.notiz) + '">' +
                  '<button type="button" class="quiet mini r-go">' + esc(W.keep) + '</button></div>';
              }).join('') : '');
            [].forEach.call(pane.querySelectorAll('.rate'), function (r) {
              r.querySelector('.r-go').onclick = function () {
                post({ action: 'sitzt', rehearsal: r.dataset.id, iso: iso, sitzt: r.querySelector('.r-sitzt').value, notiz: r.querySelector('.r-notiz').value })
                  .then(function (x) { if (x.ok) back(iso, true); else alert(W.failed); }).catch(function () { alert(W.failed); });
              };
            });
            meine(); zeige(tab || 'probe');
            return;
          }
          // who can be in it: whoever gave time that day, and whoever is in it already;
          // their window is what is chosen at first, any time of day can be chosen
          var cand = {};
          Object.keys(f).forEach(function (b) {
            cand[b] = { lo: Math.ceil(f[b][0] / 15) * 15, hi: Math.floor(Math.min(f[b][1], 23 * 60 + 45) / 15) * 15 };
          });
          var inIt = {};
          (D ? D.rows : []).forEach(function (r) {
            inIt[r.b] = r;
            var c = cand[r.b] || { lo: mins(r.von), hi: mins(r.bis) };
            cand[r.b] = { lo: Math.min(c.lo, mins(r.von)), hi: Math.max(c.hi, mins(r.bis)) };
          });
          // and everybody else of the company, at any time of day: the
          // director may have settled it on the phone
          var ohne = {}, sonst = { von: (D && D.von) || preset.von || '19:00', bis: (D && D.bis) || preset.bis || '22:00' };
          ENSEMBLE.concat([ME]).forEach(function (b) {
            if (cand[b] && cand[b].hi - cand[b].lo >= 15) return;
            if (!(b === ME && regie)) ohne[b] = true;   // the director is always free
            cand[b] = { lo: 6 * 60, hi: 23 * 60 + 45 };
          });
          // those in it first, by start; then whoever else has time
          var list = Object.keys(cand).filter(function (b) { return cand[b].hi - cand[b].lo >= 15; })
            .sort(function (a, b) {
              return (inIt[b] ? 1 : 0) - (inIt[a] ? 1 : 0) || (ohne[a] ? 1 : 0) - (ohne[b] ? 1 : 0) ||
                (inIt[a] && inIt[b] ? inIt[a].von.localeCompare(inIt[b].von) : cand[a].lo - cand[b].lo) ||
                String(names[a] || a).localeCompare(String(names[b] || b));
            });
          var opts = function (from, to, sel) {
            var o = '', seen = false;
            for (var m = from; m <= to; m += 15) { var x = hm(m); if (x === sel) seen = true; o += '<option' + (x === sel ? ' selected' : '') + '>' + x + '</option>'; }
            return (sel && !seen ? '<option selected>' + esc(sel) + '</option>' : '') + o;
          };
          // the kind: whom the director picks, or the whole company, asked to answer
          var ens = !!(D && D.ensemble);
          var ensVon = (D && D.von) || preset.von || '19:00', ensBis = (D && D.bis) || preset.bis || '22:00';
          pane.innerHTML = head +
            '<fieldset class="art"><legend class="small"><b>' + esc(W.ens_kind) + '</b></legend>' +
              '<label class="inline"><input type="radio" name="fr-art" value="auswahl"' + (ens ? '' : ' checked') + '> ' + esc(W.ens_pick) + '</label>' +
              '<label class="inline"><input type="radio" name="fr-art" value="ensemble"' + (ens ? ' checked' : '') + '> ' + esc(W.ens_all) + '</label>' +
            '</fieldset>' +
            '<div id="fr-ensemble"' + (ens ? '' : ' hidden') + '><p class="small muted" style="margin:.3rem 0">' + esc(W.ens_what) + '</p>' +
              '<span class="frei-zeit"><select id="fr-ev" aria-label="' + esc(W.von) + '">' + opts(6 * 60, 23 * 60 + 30, ensVon) + '</select>' +
              '<span>–</span><select id="fr-eb" aria-label="' + esc(W.bis) + '">' + opts(6 * 60 + 15, 23 * 60 + 45, ensBis) + '</select></span></div>' +
            '<div id="fr-personen"' + (ens ? ' hidden' : '') + '>' +
            '<p class="small" style="margin:.4rem 0"><b>' + esc(W.frei_title) + '</b></p>' +
            // one time for everybody ticked, instead of row by row
            (list.length > 1 ? '<div class="frei-alle"><span class="small">' + esc(W.frei_all) + '</span>' +
              '<span class="frei-zeit"><select id="fr-av" aria-label="' + esc(W.von) + '">' + opts(6 * 60, 23 * 60 + 30, sonst.von) + '</select>' +
              '<span>–</span><select id="fr-ab" aria-label="' + esc(W.bis) + '">' + opts(6 * 60 + 15, 23 * 60 + 45, sonst.bis) + '</select>' +
              '<button type="button" class="quiet mini" id="fr-alle">' + esc(W.frei_all_go) + '</button></span></div>' : '') +
            (list.length ? list.map(function (b) {
              var c = cand[b], r = inIt[b];
              return '<div class="frei-zeile' + (r ? ' an' : '') + '" data-b="' + esc(b) + '">' +
                '<label><input type="checkbox"' + (r ? ' checked' : '') + '> ' + esc(b === ME ? MYNAME : (names[b] || b)) +
                (ohne[b] && !r ? ' <span class="small muted">(' + esc(nein.indexOf(b) >= 0 ? W.bars_no : W.frei_leer) + ')</span>' : '') + '</label>' +
                '<span class="frei-zeit"><select class="fv" aria-label="' + esc(W.von) + '">' + opts(6 * 60, 23 * 60 + 30, r ? r.von : ohne[b] ? sonst.von : hm(c.lo)) + '</select>' +
                '<span>–</span><select class="fb" aria-label="' + esc(W.bis) + '">' + opts(6 * 60 + 15, 23 * 60 + 45, r ? r.bis : ohne[b] ? sonst.bis : hm(c.hi)) + '</select></span></div>';
            }).join('') : '<p class="small muted">' + esc(W.frei_nobody) + '</p>') + '</div>' +
            '<label for="fr-ort">' + esc(W.ort) + '</label><input type="text" id="fr-ort" maxlength="120" value="' + esc(D ? D.ort : ortStandard) + '">' +
            '<label for="fr-inhalt">' + esc(W.frei_what) + '</label><textarea id="fr-inhalt" class="fr-inhalt" maxlength="300" rows="2">' + esc(D ? D.inhalt : '') + '</textarea>' +
            '<p style="margin-top:.8rem"><button type="button" id="fr-go">' + esc(D ? W.save : ens ? W.ens_go : W.go) + '</button> ' +
            (D ? '<a class="btn quiet" id="fr-msg" target="_blank" rel="noopener" href="https://wa.me/?text=' +
                 encodeURIComponent(D.message) + '">' + esc(W.whatsapp) + '</a> ' +
                 '<button type="button" id="fr-weg" class="quiet">' + esc(W.cancel) + '</button>' : '') + '</p>';
          // what is rehearsed: the whole text in view, the field grows with it
          var inhaltEl = document.getElementById('fr-inhalt');
          if (inhaltEl) { var grow = function () { inhaltEl.style.height = 'auto'; inhaltEl.style.height = (inhaltEl.scrollHeight + 2) + 'px'; };
            inhaltEl.addEventListener('input', grow); setTimeout(grow, 0); }
          var zeilen = [].slice.call(pane.querySelectorAll('.frei-zeile'));
          zeilen.forEach(function (z) {
            var box = z.querySelector('input');
            [].forEach.call(z.querySelectorAll('select'), function (s) {
              s.addEventListener('change', function () { box.checked = true; z.classList.add('an'); });
            });
            box.addEventListener('change', function () { z.classList.toggle('an', box.checked); });
          });
          var art = function () { var r = pane.querySelector('input[name="fr-art"]:checked'); return r ? r.value : 'auswahl'; };
          [].forEach.call(pane.querySelectorAll('input[name="fr-art"]'), function (r) {
            r.addEventListener('change', function () {
              document.getElementById('fr-ensemble').hidden = art() !== 'ensemble';
              document.getElementById('fr-personen').hidden = art() === 'ensemble';
              if (!D) go.textContent = art() === 'ensemble' ? W.ens_go : W.go;
            });
          });
          var send = function (data) {
            go.disabled = true;
            post(data).then(function (r) { return r.json().catch(function () { return {}; }); })
              .then(function (j) { if (j.ok) back(iso); else { go.disabled = false; alert(W.failed); } })
              .catch(function () { go.disabled = false; alert(W.failed); });
          };
          var alle = document.getElementById('fr-alle');
          if (alle) alle.onclick = function () {
            var a = document.getElementById('fr-av').value, e = document.getElementById('fr-ab').value;
            if (e <= a) { alert(W.falsch); return; }
            var ticked = zeilen.filter(function (z) { return z.querySelector('input').checked; });
            if (!ticked.length) { alert(W.frei_pick); return; }
            ticked.forEach(function (z) { z.querySelector('.fv').value = a; z.querySelector('.fb').value = e; });
          };
          var go = document.getElementById('fr-go');
          if (go) go.onclick = function () {
            if (art() === 'ensemble') {
              var ev = document.getElementById('fr-ev').value, eb = document.getElementById('fr-eb').value;
              if (eb <= ev) { alert(W.falsch); return; }
              if (blocked && !D && !confirm(W.frei_blocked)) return;
              send({ action: 'frei', ensemble: '1', iso: iso, von: ev, bis: eb,
                     place: document.getElementById('fr-ort').value, inhalt: document.getElementById('fr-inhalt').value });
              return;
            }
            var g = zeilen.filter(function (z) { return z.querySelector('input').checked; }).map(function (z) {
              return { b: z.dataset.b, von: z.querySelector('.fv').value, bis: z.querySelector('.fb').value };
            });
            if (!g.length) { alert(W.frei_pick); return; }
            if (g.some(function (x) { return x.bis <= x.von; })) { alert(W.falsch); return; }
            if (blocked && !D && !confirm(W.frei_blocked)) return;
            var data = { action: 'frei', iso: iso, wer: g.map(function (x) { return x.b; }).join(','),
                         place: document.getElementById('fr-ort').value, inhalt: document.getElementById('fr-inhalt').value };
            g.forEach(function (x) { data['von_' + x.b] = x.von; data['bis_' + x.b] = x.bis; });
            send(data);
          };
          var weg = document.getElementById('fr-weg');
          if (weg) weg.onclick = function () {
            if (!confirm(W.cancel_confirm.replace('#', D.ensemble ? W.ens_title : W.frei_name.replace('#', D.names)))) return;
            post({ action: 'loesen', rehearsal: D.id }).then(function (r) { if (r.ok) back(iso); else alert(W.failed); })
              .catch(function () { alert(W.failed); });
          };
          meine(); zeige(tab || (D ? 'probe' : 'zeit'));
        })();
        if (!withProbe) zeige('zeit');

        if (!edit) return;
        if (regie && gI) document.getElementById('sperrt').onclick = function () {
          gI.value = blocked ? '' : '1';
          td.classList.toggle('blocked', !blocked);
          // struck: nobody's availability shows any more; lifted: it comes back - so the day is drawn anew
          if (!blocked) { td.classList.remove('others', 'me', 'allfree'); var wh = td.querySelector('.who'); if (wh) wh.remove(); }
          schleier.hidden = true; speichere().then(function () { back(iso); });
        };
        document.getElementById('jat').onclick = function () {
          var a = document.getElementById('tv').value, b = document.getElementById('tb').value;
          if (!a && !b) { a = preset.von; b = preset.bis; }
          if (!a || !b || b <= a) { alert(W.falsch); return; }
          tI.value = '1'; vI.value = a; bI.value = b; if (nI) nI.value = '';
          td.classList.add('me'); td.classList.remove('nein');
          td.querySelector('.time').textContent = a + '–' + b;
          preset = { von: a, bis: b };
          schleier.hidden = true; zaehle(); speichere();
        };
        // what I had given for the day goes, from the page as well
        var vergiss = function () {
          var chip = document.querySelector('.chip[data-iso="' + iso + '"]');
          if (chip) chip.remove();
        };
        document.getElementById('neint').onclick = function () {
          tI.value = ''; vI.value = ''; bI.value = ''; if (nI) nI.value = '1';
          vergiss();
          td.classList.remove('me', 'others'); td.classList.add('nein');
          td.querySelector('.time').textContent = '';
          schleier.hidden = true; zaehle(); speichere();
        };
        document.getElementById('offen').onclick = function () {
          tI.value = ''; vI.value = ''; bI.value = ''; if (nI) nI.value = '';
          vergiss();
          td.classList.remove('me', 'nein');
          if (others.length) td.classList.add('others');
          td.querySelector('.time').textContent = '';
          schleier.hidden = true; zaehle(); speichere();
        };
      }

      document.querySelectorAll('.month td.day').forEach(function (td) {
        td.addEventListener('click', function () { oeffne(td); });
      });
      zaehle();
      // back from saving a date: its month, the day closed again (zu=1); a link to a day opens it
      var query = new URLSearchParams(location.search), wanted = query.get('tag');
      var td0 = wanted && document.querySelector('.month td.day[data-iso="' + wanted + '"]');
      if (td0) { zeigeMonat(months.indexOf(td0.closest('.month'))); if (query.get('zu') !== '1') oeffne(td0); }
    })();
    <\/script>` });
}

/* ---------------------------------------------------------------------
   Administration: the projects of this installation.

   For whoever runs the server, not for a director. Creating a project
   needs the director's address - the code is sent by hand, and the
   address is what makes sending it again possible.
   --------------------------------------------------------------------- */
const navAdmin = `<nav><a href="/theater/admin/abmelden">${t('nav.signout')}</a></nav>`;

const adminLoginPage = (m) => page({
  title: t('admin.title'), narrow: true,
  body: `
    <p class="eyebrow">${t('app.name')}</p>
    <h1>${t('admin.title')}</h1>
    <p class="muted">${t('admin.login_what')}</p>
    ${notice(m)}
    <div class="box">
      <form method="post" action="/theater/admin">
        <label for="key">${t('admin.key')}</label>
        <input type="password" id="key" name="key" autocomplete="off" required autofocus>
        <button type="submit">${t('entry.continue')}</button>
      </form>
    </div>` });

function adminPage(projects, m, fresh, entry) {
  const mailto = (f) => 'mailto:' + encodeURIComponent(f.email) +
    '?subject=' + encodeURIComponent(t('admin.mail_subject', { title: f.titel })) +
    '&body=' + encodeURIComponent(t('admin.mail_body',
      { title: f.titel, code: f.code, url: entry }));

  const freshBox = !fresh ? '' : `
    <div class="box important">
      <p class="eyebrow">${t('admin.fresh_title', { title: h(fresh.titel) })}</p>
      <p><b>${t('admin.fresh_code')}</b> <code id="freshcode">${h(fresh.code)}</code></p>
      <p class="small">${t('admin.fresh_what')}</p>
      ${fresh.email ? `<p><b>${t('admin.fresh_email')}</b> ${h(fresh.email)}
        \u2013 <a class="btn quiet mini" href="${h(mailto(fresh))}">${t('admin.send_mail')}</a></p>` : ''}
    </div>`;

  const row = (p) => `<tr>
      <td><b>${h(p.titel)}</b><div class="small muted"><code>${h(p.id)}</code></div></td>
      <td class="small">${p.angelegt ? h(L.date(p.angelegt, { dateStyle: 'medium' })) : '\u2014'}</td>
      <td class="small">${p.email ? `<a href="mailto:${h(p.email)}">${h(p.email)}</a>` : '\u2014'}</td>
      <td class="small">${t('admin.figures', { people: p.people, rehearsals: p.rehearsals,
        entered: p.withEntry })}${p.quelle ? `
        ${actionForm('/theater/admin', 'quelle', { id: p.id },
          `<input type="url" name="url" value="${h(p.quelle.url || '')}" placeholder="https://docs.google.com/document/d/\u2026/export?format=docx"
                  aria-label="${h(t('admin.source'))}" style="min-width:16rem">
           <button class="quiet mini" type="submit">${h(t('admin.source_save'))}</button>`, { cssClass: 'adminsource' })}
        <div class="muted">${p.quelle.url ? sourceState(p.quelle) : t('admin.source_what')}</div>` : ''}${p.akte?.length ? `
        ${actionForm('/theater/admin', 'akte', { id: p.id }, `<span class="actpick">${p.akte.map(a =>
          `<label class="inline"><input type="checkbox" name="akt_${a.nr}" value="1"${!p.akteFrei || p.akteFrei.includes(a.nr) ? ' checked' : ''}> ${
          h(a.nr + '. ' + (a.name || ''))}</label>`).join('')}</span>
          <button class="quiet mini" type="submit">${h(t('proj.acts'))}</button>`)}` : ''}</td>
      <td>
        ${actionForm('/theater/admin', 'code', { id: p.id },
          '<button class="quiet mini" type="submit">' + h(t('admin.new_code')) + '</button>',
          { confirm: t('admin.new_code_confirm') })}
        ${actionForm('/theater/admin', 'loeschen', { id: p.id },
          `<input type="text" name="bestaetigung" placeholder="${h(t('admin.delete_what'))}"
                  aria-label="${h(t('admin.delete_what'))}">
           <button class="quiet mini" type="submit">${h(t('admin.delete'))}</button>`,
          { confirm: t('admin.delete_confirm', { title: p.titel }) })}
      </td>
    </tr>`;

  return page({ title: t('admin.title'), nav: navAdmin, body: `
    <p class="eyebrow">${t('app.name')}</p>
    <h1>${t('admin.title')}</h1>
    ${notice(m)}
    ${freshBox}
    <h2>${t('admin.projects')} (${projects.length})</h2>
    ${projects.length ? `<table class="plan"><tr>
        <th>${t('admin.col_title')}</th><th>${t('admin.col_created')}</th>
        <th>${t('admin.col_email')}</th><th>${t('admin.col_state')}</th><th></th></tr>
      ${projects.map(row).join('')}</table>`
      : `<p class="muted">${t('admin.none')}</p>`}
    <p class="small muted">${t('admin.delete_note')}</p>

    <h2>${t('admin.new')}</h2>
    <form method="post" action="/theater/admin">
      <input type="hidden" name="action" value="neu">
      <div class="row">
        <div><label for="titel">${t('admin.field_title')}</label>
          <input type="text" id="titel" name="titel" required maxlength="120"></div>
        <div><label for="email">${t('admin.field_email')}</label>
          <input type="email" id="email" name="email" required maxlength="200"></div>
      </div>
      <p class="small muted" style="margin-top:.6rem">${t('admin.email_what')}</p>
      <button type="submit">${t('admin.create')}</button>
    </form>` });
}


/* ---------------------------------------------------------------------
   Comments in the documents, and the overlays that go with them.

   The tool sets the documents and knows nothing of people. What is
   added here after <body>: the comments the viewer may see, a script
   that shows them beside the lines and takes new ones on a double
   click, and - in the rehearsal plan - a way to jump between the
   scenes of a rehearsal. Nothing of it prints.
   --------------------------------------------------------------------- */
function docExtras(token, doc, me, comments, canSeeAll, people = [], learn = { keys: {}, steps: {}, kann: {} }, props = []) {
  const data = {
    token, doc, all: !!canSeeAll, props,
    me: me ? { b: me.b, name: me.name || me.b } : null,
    // the start button: a member's own start, the director's project, else the entry
    home: me ? '/theater/mit' : canSeeAll ? '/theater/projekt' : '/theater',
    people, keys: learn.keys || {}, steps: learn.steps || {}, known: learn.known || {}, kann: learn.kann || {},
    comments: comments.map(c => ({ id: c.id, nr: c.nr, text: c.text, wer: c.wer,
      name: c.name || c.wer, datum: c.datum, frage: !!c.frage, antwort: c.antwort || null,
      erledigt: !!c.erledigt })),
    locale: L.locale,
    t: {
      new_: t('kd.new'), text: t('kd.text'), question: t('kd.question'), save: t('kd.save'),
      cancel: t('kd.cancel'), comments: t('kd.comments'), answer: t('kd.answer'),
      del: t('kd.delete'), signin: t('kd.signin'), hint: t('kd.hint'), scenes: t('kd.scenes'),
      rehearsals: t('kd.all_rehearsals'), close: t('kd.close'), question_mark: t('kd.question_mark'),
      done: t('kd.done'), failed: t('kd.failed'),
      rehearsal: t('kd.rehearsal'), scene: t('kd.scene'), prev: t('kd.prev_comment'),
      next: t('kd.next_comment'), none: t('kd.no_comments'),
      prev_mine: t('kd.prev_mine'), next_mine: t('kd.next_mine'),
      person: t('kd.person'), zoom_in: t('kd.zoom_in'), zoom_out: t('kd.zoom_out'), scene_of: t('kd.scene_of'),
      check: t('kd.check'), check_title: t('kd.check_title'), check_hint: t('kd.check_hint'),
      kann: t('kd.kann'), kann_fuer: t('kd.kann_fuer', { who: '#' }), home: t('kd.home'),
      goto: t('kd.goto'), goto_go: t('kd.goto_go'), goto_range: t('kd.goto_range'), goto_done: t('kd.goto_done'),
      check_ok: t('kd.check_ok'), check_no: t('kd.check_no'), check_step: t('kd.check_step'),
      hint_touch: t('kd.hint_touch'),
      more: t('kd.more'), font: t('kd.font'), adhoc: t('kd.adhoc'), adhoc_title: t('kd.adhoc_title'),
      adhoc_what: t('kd.adhoc_what'), adhoc_start: t('kd.adhoc_start'), adhoc_change: t('kd.adhoc_change'),
      adhoc_end: t('kd.adhoc_end'), adhoc_chosen: t('kd.adhoc_chosen'), adhoc_speeches: t('kd.adhoc_speeches'),
      adhoc_none: t('kd.adhoc_none'), jump_who: t('kd.jump_who'),
      first_mine: t('kd.first_mine'), last_mine: t('kd.last_mine'),
      props: t('prop.bar'), props_pick: t('prop.pick'), prop_prev: t('prop.prev'), prop_next: t('prop.next'),
      prop_end: t('prop.end'), prop_first: t('prop.first'), prop_last: t('prop.last'), prop_places: t('prop.places'),
      prop_none: t('prop.none_here'),
    },
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return `<style>
  .kmt-badge { display:inline-block; margin-left:.4em; padding:0 .45em; border-radius:1em;
    border:1px solid #b3272d; color:#b3272d; font:600 11px/1.6 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;
    cursor:pointer; vertical-align:middle; user-select:none }
  .kmt-badge.q { background:#b3272d; color:#fff }
  .kmt-hint { position:fixed; right:12px; bottom:12px; background:#f6f4f1; border:1px solid #d8d3cc;
    border-radius:.4rem; padding:.4rem .7rem; font:13px/1.4 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;
    color:#6b655c; z-index:40 }
  .kmt-veil { position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,.45); z-index:60;
    display:flex; align-items:center; justify-content:center; padding:1rem }
  .kmt-box { background:#fff; color:#1c1a18; border-radius:.4rem; padding:1rem 1.2rem; width:100%;
    max-width:36rem; max-height:88vh; overflow:auto; box-shadow:0 12px 40px rgba(0,0,0,.35);
    font:15px/1.5 -apple-system,"Segoe UI",Roboto,Arial,sans-serif }
  .kmt-box h3 { margin:0 0 .5rem; font-size:1.05rem }
  .kmt-box .snip { color:#6b655c; font-style:italic; margin-bottom:.6rem }
  .kmt-box textarea { width:100%; min-height:5rem; font:inherit; padding:.4rem; box-sizing:border-box }
  .kmt-box label { display:block; margin:.5rem 0 }
  .kmt-box button { font:inherit; font-weight:600; padding:.4rem .9rem; border-radius:.3rem; border:1px solid #b3272d;
    background:#b3272d; color:#fff; cursor:pointer; margin:.6rem .4rem 0 0 }
  .kmt-box button.q { background:#fff; color:#1c1a18; border-color:#a9a29a }
  .kmt-item { border-top:1px solid #e6e1da; padding:.5rem 0 }
  .kmt-item .who { font-size:.85em; color:#6b655c }
  .kmt-item .q { color:#b3272d; font-weight:600; font-size:.85em }
  .kmt-item .ans { margin:.3rem 0 0 1rem; padding-left:.6rem; border-left:3px solid #166b34 }
  .kmt-item .del { float:right; font-size:.8em; color:#b3272d; background:none; border:0; padding:0; margin:0; cursor:pointer }
  .kmt-nav a { display:block; padding:.25rem 0; color:#b3272d; text-decoration:none }
  .kmt-nav a.on { font-weight:700 }
  .kmt-nav .grp { margin-top:.8rem; font-weight:600; color:#6b655c; font-size:.85em; text-transform:uppercase; letter-spacing:.05em }
  p.speech.kmt-mine { border-left:3px solid #b3272d; padding-left:.5em; margin-left:-.5em; background:rgba(179,39,45,.05) }
  mark.kmt-me { background:#ffe58a; color:inherit; font-weight:700; padding:0 .1em }
  @media print { p.speech.kmt-mine { background:transparent } }
  .kmt-bar { position:fixed; top:0; left:0; right:0; z-index:45; display:flex; flex-wrap:wrap; gap:.4rem;
    align-items:center; padding:.35rem .8rem; background:#f6f4f1; border-bottom:1px solid #d8d3cc;
    font:13px/1.4 -apple-system,"Segoe UI",Roboto,Arial,sans-serif; color:#1c1a18 }
  .kmt-bar select { font:inherit; padding:.15rem .3rem; max-width:14rem }
  .kmt-bar button { font:inherit; padding:.15rem .6rem; border:1px solid #a9a29a; border-radius:.3rem;
    background:#fff; color:#1c1a18; cursor:pointer }
  .kmt-bar .cnt { color:#6b655c }
  /* The bar carries one row of the few buttons that are always wanted,
     and above it a line saying whom stepping follows. Everything else
     lives in a sheet that slides up over the text. */
  .kmt-bar { flex-direction:column; align-items:stretch; flex-wrap:nowrap; gap:.3rem }
  .kmt-row { display:flex; gap:.4rem; align-items:stretch }
  .kmt-row button { flex:0 0 auto; min-height:2.7rem; font-weight:600 }
  .kmt-row > .w10 { flex:10 1 0; min-width:0; padding-left:0; padding-right:0 }
  .kmt-row > .w35 { flex:30 1 0; min-width:0; font-size:1.15em }
  .kmt-row #kmt-goto svg { width:1.35rem; height:1.35rem; fill:none; stroke:currentColor; stroke-width:1.9;
    stroke-linecap:round; stroke-linejoin:round; vertical-align:middle }
  .kmt-sheet #kmt-goto-form input { flex:1 1 auto; min-width:0; font-size:1.3rem; text-align:center }
  .kmt-sheet #kmt-goto-form button { flex:0 0 30% }
  .kmt-row .kmt-checkbtn { display:inline-flex; align-items:center; justify-content:center; gap:.35rem }
  .kmt-row .kmt-checkbtn svg { width:1.35rem; height:1.35rem; flex:none; fill:none; stroke:currentColor; stroke-width:1.9;
    stroke-linecap:round; stroke-linejoin:round }
  .kmt-row .kmt-checkbtn .lbl2 { display:none }
  @media (min-width:701px) { .kmt-row .kmt-checkbtn .lbl2 { display:inline; overflow:hidden; text-overflow:ellipsis; white-space:nowrap } }
  .kmt-sheet button.wide { width:100% }
  .kmt-sheet button.accent { border-color:#b3272d; color:#b3272d; font-weight:600 }
  .kmt-sheet button.accent.on { background:#b3272d; color:#fff }
  .kmt-row button.accent { border-color:#b3272d; color:#b3272d }
  .kmt-row button.kmt-end { opacity:.4 }
  .kmt-row a.kmt-home { display:inline-flex; align-items:center; justify-content:center; min-height:2.7rem;
    border:1px solid #a9a29a; border-radius:.3rem; background:#fff; color:#1c1a18; text-decoration:none }
  .kmt-row a.kmt-home svg { width:1.35rem; height:1.35rem; fill:none; stroke:currentColor; stroke-width:1.9;
    stroke-linecap:round; stroke-linejoin:round }
  .kmt-toast { position:fixed; left:50%; bottom:12px; transform:translateX(-50%); z-index:50; max-width:90vw;
    background:#1c1a18; color:#fff; border-radius:.4rem; padding:.5rem .9rem; text-align:center;
    font:14px/1.4 -apple-system,"Segoe UI",Roboto,Arial,sans-serif; box-shadow:0 4px 16px rgba(0,0,0,.25) }
  .kmt-toast[hidden] { display:none }
  .kmt-strip { display:flex; align-items:center; gap:.5rem; min-height:1.4rem; color:#6b655c }
  .kmt-strip .names { font-weight:700; color:#b3272d }
  .kmt-strip .grow { flex:1 1 auto; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
  .kmt-strip button { font:inherit; padding:.1rem .5rem; border:1px solid #a9a29a; border-radius:.3rem;
    background:#fff; color:#1c1a18; cursor:pointer }
  .kmt-sheet-veil { position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,.35); z-index:65 }
  .kmt-sheet { position:fixed; left:0; right:0; bottom:0; z-index:70; background:#fff; color:#1c1a18;
    border-top:1px solid #d8d3cc; border-radius:.6rem .6rem 0 0; box-shadow:0 -10px 30px rgba(0,0,0,.2);
    padding:.8rem 1rem 1.1rem; max-height:82vh; overflow:auto; display:flex; flex-direction:column; gap:.7rem;
    font:15px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif }
  .kmt-sheet > * { flex:none }      /* taller than the screen: scroll, never squeeze */
  .kmt-sheet .head { display:flex; align-items:center; gap:.6rem }
  .kmt-sheet .head h3 { margin:0; font-size:1.05rem; flex:1 1 auto }
  .kmt-sheet .slbl { display:block; font-size:.85em; color:#6b655c; margin-bottom:.2rem }
  /* The sheet sits inside the bar, so the bar's own narrow rules - the
     phone one especially - would squeeze its fields. Outrank them. */
  .kmt-bar .kmt-sheet select, .kmt-bar .kmt-sheet button { font:inherit; max-width:none }
  .kmt-sheet select { width:100%; box-sizing:border-box; min-height:2.7rem; padding:.2rem .4rem;
    border:1px solid #a9a29a; border-radius:.3rem; background:#fff; color:#1c1a18 }
  .kmt-sheet button { min-height:2.7rem; padding:.2rem .8rem; border:1px solid #a9a29a; border-radius:.3rem;
    background:#fff; color:#1c1a18; cursor:pointer }
  .kmt-sheet button.go { border-color:#b3272d; background:#b3272d; color:#fff; font-weight:600 }
  .kmt-sheet .pair { display:flex; gap:.6rem }
  .kmt-sheet .pair > * { flex:1 1 0; min-width:0 }
  .kmt-sheet .who-list { border:1px solid #d8d3cc; border-radius:.4rem; overflow:hidden }
  .kmt-sheet .who-row { display:flex; align-items:center; gap:.7rem; padding:0 .7rem; min-height:2.9rem;
    border-bottom:1px solid #f0ece6; cursor:pointer }
  .kmt-sheet .who-row:last-child { border-bottom:0 }
  .kmt-sheet .who-row.on { background:#fbf6f6 }
  .kmt-sheet .who-row input { width:1.15rem; height:1.15rem; accent-color:#b3272d }
  /* the booklet's own stylesheet underlines names; not here */
  .kmt-sheet .who-row .nm { flex:1 1 auto; font-weight:600; text-decoration:none; color:#1c1a18 }
  .kmt-sheet .who-row .n { font-size:.85em; color:#6b655c }
  /* display:flex above would beat the hidden attribute on its own */
  .kmt-sheet[hidden], .kmt-sheet-veil[hidden] { display:none }
  /* A long press is how the comment is reached on a phone. The system
     wants the same gesture for selecting a word and showing it in the
     dictionary, and wins - so selection comes off the lines, but only
     where the pointer is a finger. A mouse keeps it, and with it
     double-click and copying. */
  @media (pointer: coarse) {
    main p, main td p { -webkit-user-select:none; user-select:none; -webkit-touch-callout:none }
  }
  body.kmt-has-bar { padding-top:3.2rem }
  /* A- and A+ change the text, not the bar, its sheets or the dialogs;
     on screen the text starts a tenth larger than the A4 layout */
  main { zoom:calc(var(--kmt-zoom, 1) * 1.1) }
  @media print { main { zoom:1 } }
  .kmt-cur { outline:2px solid #b3272d; outline-offset:3px; border-radius:3px }
  .kmt-bar button.on { background:#b3272d; color:#fff; border-color:#b3272d }
  /* In the rehearsal plan the boxes of rehearsal and scene (and the line
     that ends one) are left out, on screen and in print - they interrupt
     reading. The sheet behind "more" still jumps between them. */
  main.plan .szkopf, main.plan tr.szrow, main.plan p.szende { display:none !important }
  p.speech.kmt-veiled { cursor:pointer }
  p.speech.kmt-s0 .kmt-text { color:transparent; background:#d9d4cc; border-radius:3px }
  p.speech.kmt-s0 .kmt-text * { color:transparent !important; background:transparent !important }
  /* Kursives in einer Replik ist Betonung - sie gehoert zum Text und
     wird mitverdeckt. Nur was in Klammern steht, ist Regieanweisung
     und bleibt lesbar. */
  p.speech.kmt-s0 .kmt-text .dir, p.speech.kmt-s0 .kmt-text .kmt-dir,
  p.speech.kmt-s0 .kmt-text [data-sem="regieanweisung"] { color:#5a554d !important }
  p.speech.kmt-s1 .kmt-text { display:none }
  p.speech:not(.kmt-s1) .kmt-veil-ph { display:none }
  .kmt-veil-ph { color:#6b655c; letter-spacing:.04em }
  .kmt-check-ui { display:inline-flex; gap:.3rem; margin-left:.5rem; vertical-align:middle }
  .kmt-check-ui button { font:600 12px/1.7 -apple-system,"Segoe UI",Roboto,Arial,sans-serif; padding:0 .6rem;
    border-radius:1em; border:1px solid; cursor:pointer; color:#fff }
  .kmt-check-ui .ok { background:#166b34; border-color:#166b34 }
  .kmt-check-ui .no { background:#b3272d; border-color:#b3272d }
  p.speech.kmt-ok { border-left-color:#166b34; background:rgba(22,107,52,.08) }
  /* the director's view: a green bar beside what was last answered "I know it" */
  p.speech.kmt-kann { box-shadow:-7px 0 0 0 #2f9e5a }
  @media print { p.speech.kmt-kann { box-shadow:none } }
  p.speech.kmt-no { background:rgba(179,39,45,.12) }
  .kmt-step { font-size:.75em; color:#6b655c; margin-left:.3em; white-space:nowrap }
  /* Haken neben der eigenen Stelle: sitzt der Text? */
  .kmt-haken { float:left; margin:.15em .45em 0 -1.6em; cursor:pointer; line-height:1 }
  .kmt-haken input { width:1.05em; height:1.05em; margin:0; accent-color:#2f9e5a; cursor:pointer }
  @media (max-width:700px) { .kmt-haken { margin-left:-1.2em } }
  @media print { .kmt-haken { display:none } }
  @media print { .kmt-text { color:inherit !important; background:none !important; display:inline !important }
    .kmt-check-ui, .kmt-veil-ph, .kmt-step { display:none !important } }
  @media (max-width:700px) {
    .kmt-bar { top:auto; bottom:0; border-bottom:0; border-top:1px solid #d8d3cc; font-size:14px; gap:.3rem .35rem; padding:.4rem .5rem }
    .kmt-bar select, .kmt-bar button { font-size:14px; padding:.3rem .4rem; max-width:9.5rem }
    .kmt-bar .lbl, .kmt-bar .cnt { display:none }
    .kmt-bar .grp { display:inline-flex; gap:.3rem }
    table.cast th { letter-spacing:.02em; word-break:normal; hyphens:none }
    body.kmt-has-bar { padding-top:0; padding-bottom:8rem }
    .kmt-hint { bottom:8.2rem; font-size:12px }
    /* the A4 layout let go: full width, readable type */
    body { max-width:none !important; margin:0 !important; padding:0 .7rem !important; font-size:17px !important; line-height:1.4 !important }
    main, main.plan { width:auto !important; max-width:100% !important; box-sizing:border-box }
    main.plan { padding-left:6mm !important }
    table.split { width:100% !important; table-layout:fixed }
    /* a long word in a narrow column must not widen the page - the phone
       would zoom the whole view out to fit it */
    main p, main td, main th, main li { overflow-wrap:anywhere; -webkit-hyphens:auto; hyphens:auto }
    table.split td, table.split th { width:50% !important }
    table.cast { width:100%; font-size:.78em }
    table.cast td, table.cast th { word-break:break-word }
    main.plan .szkopf .lin { width:34vw } main.plan .szkopf .lin.kurz { width:16vw }
    .kmt-box { font-size:16px }
  }
  /* props: the marks, and the strip at the top while one is followed */
  mark.kmt-prop { background:#cfe8ff; color:inherit; border-radius:2px; padding:0 .08em; box-shadow:0 0 0 1px #7fb3e0 }
  .kmt-propbar { position:fixed; left:0; right:0; top:0; z-index:44; display:flex; align-items:center; gap:.5rem;
    padding:.35rem .6rem; background:#eaf4fd; border-bottom:1px solid #7fb3e0;
    font:15px/1.3 -apple-system,"Segoe UI",Roboto,Arial,sans-serif; color:#1c1a18 }
  .kmt-propbar[hidden] { display:none }
  .kmt-propbar .ic { font-size:1.5rem; line-height:1 }
  .kmt-propbar .nm { flex:1 1 auto; min-width:0; font-weight:700; text-decoration:none; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
  .kmt-propbar button { flex:0 0 auto; min-width:3.2rem; min-height:2.5rem; font:inherit; font-size:1.1em; font-weight:600;
    border:1px solid #7fb3e0; border-radius:.3rem; background:#fff; color:#1c1a18; cursor:pointer }
  .kmt-propbar button.x { min-width:2.5rem; color:#6b655c }
  .kmt-row #kmt-props svg { width:1.35rem; height:1.35rem; fill:none; stroke:currentColor; stroke-width:1.9;
    stroke-linecap:round; stroke-linejoin:round; vertical-align:middle }
  .kmt-sheet .who-row .pic { text-decoration:none; font-size:1.4rem; width:1.8rem; text-align:center }
  @media print { .kmt-propbar { display:none !important } mark.kmt-prop { background:none; box-shadow:none } }
  @media print { .kmt-badge, .kmt-hint, .kmt-toast, .kmt-veil, .kmt-bar { display:none !important }
    body.kmt-has-bar { padding:0 } }
  </style>
  <script id="kmt-data" type="application/json">${json}</script>
  <script>
  // The script sits right after <body>; the document below it is not
  // parsed yet, so everything waits for the DOM.
  document.addEventListener('DOMContentLoaded', function () {
    var D = JSON.parse(document.getElementById('kmt-data').textContent);
    var T = D.t, byNr = {};
    D.comments.forEach(function (c) { (byNr[c.nr] = byNr[c.nr] || []).push(c); });
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var when = function (iso) { try { return new Date(iso).toLocaleString(D.locale, { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; } };
    var veil = null;
    function close() { if (veil) { veil.parentNode.removeChild(veil); veil = null; } }
    function open(html) {
      close();
      veil = document.createElement('div'); veil.className = 'kmt-veil';
      veil.innerHTML = '<div class="kmt-box">' + html + '</div>';
      veil.addEventListener('click', function (e) { if (e.target === veil) close(); });
      document.body.appendChild(veil);
      return veil.firstChild;
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });

    /* ---- anchors on every cue, so a link can point at a line ---- */
    var paras = [].slice.call(document.querySelectorAll('main p[data-nr]'));
    paras.forEach(function (p) { if (p.dataset.nr) p.id = 'nr-' + p.dataset.nr; });
    if (/^#nr-\\d+$/.test(location.hash)) { var tgt = document.getElementById(location.hash.slice(1)); if (tgt) tgt.scrollIntoView({ block: 'center' }); }

    /* ---- badges ---- */
    function badge(nr) {
      var p = document.getElementById('nr-' + nr); if (!p) return;
      var old = p.querySelector('.kmt-badge'); if (old) old.parentNode.removeChild(old);
      var list = byNr[nr] || []; if (!list.length) return;
      var b = document.createElement('span'); b.className = 'kmt-badge' + (list.some(function (c) { return c.frage && !c.erledigt; }) ? ' q' : '');
      b.textContent = '\u270e ' + list.length; b.title = T.comments;
      b.addEventListener('click', function (e) { e.stopPropagation(); showList(nr); });
      p.appendChild(b);
    }
    Object.keys(byNr).forEach(badge);

    function item(c) {
      return '<div class="kmt-item">' +
        ((D.all || (D.me && c.wer === D.me.b)) ? '<button class="del" data-id="' + esc(c.id) + '">' + esc(T.del) + '</button>' : '') +
        '<div class="who">' + esc(c.name) + ' \u00b7 ' + esc(when(c.datum)) +
        (c.frage ? ' \u00b7 <span class="q">' + esc(T.question_mark) + (c.erledigt ? ' \u2713 ' + esc(T.done) : '') + '</span>' : '') + '</div>' +
        '<div>' + esc(c.text).replace(/\\n/g, '<br>') + '</div>' +
        (c.antwort ? '<div class="ans"><div class="who">' + esc(T.answer) + ' \u00b7 ' + esc(c.antwort.wer || '') + ' \u00b7 ' + esc(when(c.antwort.datum)) + '</div>' +
          esc(c.antwort.text).replace(/\\n/g, '<br>') + '</div>' : '') + '</div>';
    }
    function showList(nr) {
      var list = byNr[nr] || [];
      var box = open('<h3>' + esc(T.comments) + ' \u2013 ' + nr + '</h3>' + list.map(item).join('') +
        (D.me ? '<button class="q" id="kmt-add">' + esc(T.new_).replace('{nr}', nr) + '</button>' : '') +
        '<button class="q" id="kmt-close">' + esc(T.close) + '</button>');
      box.querySelector('#kmt-close').onclick = close;
      var add = box.querySelector('#kmt-add'); if (add) add.onclick = function () { showNew(nr); };
      [].forEach.call(box.querySelectorAll('.del'), function (b) { b.onclick = function () { remove(b.dataset.id, nr); }; });
    }
    function post(fields) {
      var body = Object.keys(fields).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(fields[k]); }).join('&');
      return fetch('/theater/druck/' + D.token + '/kommentar', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: body }).then(function (r) { return r.json(); });
    }
    function showNew(nr) {
      var p = document.getElementById('nr-' + nr);
      var snip = p ? p.textContent.replace(/\\s+/g, ' ').trim().slice(0, 140) : '';
      if (!D.me) { open('<p>' + esc(T.signin) + '</p><button class="q" id="kmt-close">' + esc(T.close) + '</button>').querySelector('#kmt-close').onclick = close; return; }
      var box = open('<h3>' + esc(T.new_).replace('{nr}', nr) + '</h3><div class="snip">' + esc(snip) + '</div>' +
        '<textarea id="kmt-text"></textarea>' +
        '<label><input type="checkbox" id="kmt-q"> ' + esc(T.question) + '</label>' +
        '<button id="kmt-save">' + esc(T.save) + '</button><button class="q" id="kmt-cancel">' + esc(T.cancel) + '</button>');
      box.querySelector('#kmt-cancel').onclick = close;
      box.querySelector('#kmt-text').focus();
      box.querySelector('#kmt-save').onclick = function () {
        var text = box.querySelector('#kmt-text').value.trim(); if (!text) return;
        post({ action: 'neu', doc: D.doc, nr: nr, auszug: snip, text: text, frage: box.querySelector('#kmt-q').checked ? '1' : '', wer: D.me.b })
          .then(function (r) { if (!r.ok) { alert(T.failed); return; } (byNr[nr] = byNr[nr] || []).push(r.comment); badge(nr); showList(nr); })
          .catch(function () { alert(T.failed); });
      };
    }
    function remove(id, nr) {
      post({ action: 'loeschen', id: id, wer: D.me ? D.me.b : '' }).then(function (r) {
        if (!r.ok) { alert(T.failed); return; }
        byNr[nr] = (byNr[nr] || []).filter(function (c) { return c.id !== id; }); badge(nr); showList(nr);
      });
    }
    /* double click on a line: comment on it (or on the last cue before it) */
    /* Which line is meant, and what is its number? A continuation
       paragraph carries none, and neither does a stage direction (it is
       never itself a speech) - then the nearest speech counts: the one
       just before it in the document, or, when nothing comes before it
       (the very first paragraph of a scene), the one just after. Walking
       only through previousElementSibling missed this for a direction
       that opens a scene, inside its own <section> or <td> with nothing
       before it at that level - document order does not care about
       wrappers, so it always finds something as long as a speech exists
       anywhere on the page. */
    var allNr = null;
    var lineNr = function (target) {
      var p = target && target.closest ? target.closest('main p, main td p') : null;
      if (!p || p.classList.contains('szende') || p.closest('.szkopf')) return null;
      if (p.classList.contains('kmt-veiled')) return null;
      if (p.dataset.nr) return p.dataset.nr;
      if (!allNr) allNr = [].slice.call(document.querySelectorAll('main [data-nr]'));
      var before = null, after = null;
      for (var i = 0; i < allNr.length; i++) {
        if (p.compareDocumentPosition(allNr[i]) & Node.DOCUMENT_POSITION_FOLLOWING) { after = allNr[i]; break; }
        before = allNr[i];
      }
      var near = before || after;
      return near ? near.dataset.nr : null;
    };
    var openComment = function (nr) {
      var sel = window.getSelection && window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges();
      showNew(nr);
    };
    document.addEventListener('dblclick', function (e) {
      var nr = lineNr(e.target); if (nr) openComment(nr);
    });

    /* On a phone the double tap belongs to the system: it selects the
       word and opens the dictionary, so the comment never appeared.
       Touch gets its own gesture - press and hold. The stylesheet takes
       text selection off the lines on coarse pointers, otherwise the
       system would claim this press too. */
    var holdTimer = null, holdFrom = null;
    var dropHold = function () { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
    document.addEventListener('touchstart', function (e) {
      dropHold();
      if (e.touches.length !== 1) return;
      if (e.target.closest && e.target.closest('button, select, a, .kmt-bar, .kmt-veil, .kmt-badge')) return;
      var nr = lineNr(e.target);
      if (!nr) return;
      var t = e.touches[0];
      holdFrom = { x: t.clientX, y: t.clientY };
      holdTimer = setTimeout(function () {
        holdTimer = null;
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (x) {} }
        openComment(nr);
      }, 500);
    }, { passive: true });
    /* Scrolling is not a press: a finger that travels gives up. */
    document.addEventListener('touchmove', function (e) {
      if (!holdTimer || !holdFrom || !e.touches.length) return;
      var t = e.touches[0];
      if (Math.abs(t.clientX - holdFrom.x) > 10 || Math.abs(t.clientY - holdFrom.y) > 10) dropHold();
    }, { passive: true });
    document.addEventListener('touchend', dropHold, { passive: true });
    document.addEventListener('touchcancel', dropHold, { passive: true });

    var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    var HINT = coarse ? T.hint_touch : T.hint;
    /* Shown once, then out of the way - it would sit over the text
       forever otherwise. Abpruefen's own hint (set the same way, on
       the same element) is not touched by this timer: it only fires
       once, right after the page loads. */
    if (D.me) {
      var h = document.createElement('div'); h.className = 'kmt-hint'; h.textContent = HINT; document.body.appendChild(h);
      setTimeout(function () { if (h && h.parentNode && h.textContent === HINT) { h.parentNode.removeChild(h); } }, 5000);
    }

    /* ---- the fixed bar: start, more, checking, and back and forward.
       Top of the screen on a desk, bottom on a phone; never printed. ---- */
    var bar = document.createElement('div'); bar.className = 'kmt-bar';
    var inner = '';
    /* whose lines are marked: the signed-in person to begin with, any
       person by choice - the director works with the view that way */
    var personB = D.me ? D.me.b : (D.people[0] ? D.people[0].b : '');
    /* An ad-hoc rehearsal needs everybody's lines in front of one, so
       it is offered in the whole booklet, not in a single part book. */
    var mayAdhoc = D.doc !== 'rolle' && D.people.length > 1;
    /* What the sheet behind "more" holds: everything one reaches for
       now and then. The four buttons that are wanted all the time stay
       on the bar itself. */
    var more = '';
    if (D.people.length) more += '<div><span class="slbl">' + esc(T.person) + '</span><select id="kmt-person">' +
      D.people.map(function (x) { return '<option value="' + esc(x.b) + '"' + (x.b === personB ? ' selected' : '') + '>' + esc(x.b) + '</option>'; }).join('') +
      '</select></div>';
    // an ad-hoc rehearsal is started from here, not from the bar
    if (mayAdhoc) more += '<div><span class="slbl">' + esc(T.adhoc_title) + '</span>' +
      '<button type="button" class="accent wide" id="kmt-adhoc">' + esc(T.adhoc) + '</button></div>';
    more += '<div><span class="slbl">' + esc(T.comments) + ' <span class="cnt" id="kmt-cnt"></span></span>' +
      '<div class="pair"><button type="button" id="kmt-prev" title="' + esc(T.prev) + '">\u25c0 \u270e</button>' +
      '<button type="button" id="kmt-next" title="' + esc(T.next) + '">\u270e \u25b6</button></div></div>' +
      '<div><span class="slbl">' + esc(T.font) + '</span><div class="pair">' +
      '<button type="button" id="kmt-zoom-out" title="' + esc(T.zoom_out) + '">A\u2212</button>' +
      '<button type="button" id="kmt-zoom-in" title="' + esc(T.zoom_in) + '">A+</button></div></div>';

    inner = '<div class="kmt-strip" id="kmt-strip"></div>' +
      /* start, more, checking, go to page - small; back and forward -
         large, under the thumb (10 10 10 10 30 30) */
      '<div class="kmt-row">' +
      '<a class="kmt-home w10" id="kmt-home" href="' + esc(D.home) + '" title="' + esc(T.home) + '" aria-label="' + esc(T.home) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 9.8V20h5v-5.5h3V20h5V9.8"/></svg></a>' +
      '<button type="button" class="w10" id="kmt-more" title="' + esc(T.more) + '" aria-label="' + esc(T.more) + '">\u22ef</button>' +
      (D.people.length ? '<button type="button" class="w10 kmt-checkbtn" id="kmt-check" title="' + esc(T.check_title) + '" aria-label="' + esc(T.check) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M7.5 12.5l3 3 6-6.5"/></svg>' +
        '<span class="lbl2">' + esc(T.check) + '</span></button>' : '<span class="w10"></span>') +
      '<button type="button" class="w10" id="kmt-goto" title="' + esc(T.goto) + '" aria-label="' + esc(T.goto) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8.5l3.5 3.5v13.5H6z"/><path d="M14.5 3.5V7H18"/><path d="M9 14h6M12.8 11.6 15.2 14l-2.4 2.4"/></svg></button>' +
      // the props the director named: pick one, then follow it through the script
      (D.props.length ? '<button type="button" class="w10" id="kmt-props" title="' + esc(T.props) + '" aria-label="' + esc(T.props) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 8 12 3.8 20.5 8v8.2L12 20.5 3.5 16.2z"/><path d="M3.5 8 12 12.3 20.5 8M12 12.3v8.2"/></svg></button>' : '') +
      '<button type="button" class="w35" id="kmt-me-prev" title="' + esc(T.prev_mine) + '" aria-label="' + esc(T.prev_mine) + '">\u25c0</button>' +
      '<button type="button" class="w35" id="kmt-me-next" title="' + esc(T.next_mine) + '" aria-label="' + esc(T.next_mine) + '">\u25b6</button>' +
      '</div>' +
      '<div class="kmt-sheet-veil" id="kmt-sheet-veil" hidden></div>' +
      '<div class="kmt-sheet" id="kmt-sheet-more" hidden><div class="head"><h3>' + esc(T.more) + '</h3>' +
      '<button type="button" data-close="1" aria-label="' + esc(T.close) + '">\u2715</button></div>' + more + '</div>' +
      '<div class="kmt-sheet" id="kmt-sheet-goto" hidden><div class="head"><h3>' + esc(T.goto) + '</h3>' +
      '<button type="button" data-close="1" aria-label="' + esc(T.close) + '">\u2715</button></div>' +
      '<form id="kmt-goto-form" class="pair"><input type="text" id="kmt-goto-nr" inputmode="numeric" pattern="[0-9]*" ' +
      'autocomplete="off" aria-label="' + esc(T.goto) + '"><button type="submit" class="accent">' + esc(T.goto_go) + '</button></form>' +
      '<div class="small" id="kmt-goto-range"></div></div>' +
      (mayAdhoc ? '<div class="kmt-sheet" id="kmt-sheet-adhoc" hidden></div>' : '') +
      (D.props.length ? '<div class="kmt-sheet" id="kmt-sheet-props" hidden><div class="head"><h3>' + esc(T.props_pick) + '</h3>' +
        '<button type="button" data-close="1" aria-label="' + esc(T.close) + '">\u2715</button></div><div class="who-list" id="kmt-prop-list"></div></div>' : '');
    bar.innerHTML = inner;
    document.body.appendChild(bar); document.body.classList.add('kmt-has-bar');
    /* on a phone the bar sits at the bottom and may wrap to several rows:
       keep the page's end and the hint clear of it */
    var padBar = function () {
      var hint = document.querySelector('.kmt-hint');
      if (window.innerWidth <= 700) {
        document.body.style.paddingBottom = (bar.offsetHeight + 14) + 'px';
        if (hint) hint.style.bottom = (bar.offsetHeight + 8) + 'px';
      } else { document.body.style.paddingBottom = ''; if (hint) hint.style.bottom = ''; }
    };
    padBar(); window.addEventListener('resize', padBar); setTimeout(padBar, 300);
    var count = function () {
      var n = document.querySelectorAll('.kmt-badge').length;
      bar.querySelector('#kmt-cnt').textContent = n ? '\u270e ' + n : T.none;
    };
    count();

    /* ---- stepping: from the middle of what is on screen to the next
       (or the previous) element of the kind, framed and centred. The
       reference is always the view, never the last target - after
       scrolling by hand the step goes on from there. ---- */
    var findStep = function (dir, selector) {
      var list = [].slice.call(document.querySelectorAll(selector)).map(function (el) { return el.closest('p') || el; });
      list = list.filter(function (el, i) { return list.indexOf(el) === i; });
      var mid = window.innerHeight / 2, i;
      if (dir > 0) { for (i = 0; i < list.length; i++) if (list[i].getBoundingClientRect().top > mid) return list[i]; }
      else { for (i = list.length - 1; i >= 0; i--) if (list[i].getBoundingClientRect().bottom < mid) return list[i]; }
      return null;
    };
    // whether it went anywhere
    var step = function (dir, selector) {
      var target = findStep(dir, selector || '.kmt-badge');
      if (!target) return false;
      [].forEach.call(document.querySelectorAll('.kmt-cur'), function (x) { x.classList.remove('kmt-cur'); });
      target.classList.add('kmt-cur');
      target.scrollIntoView({ block: 'center' });
      return true;
    };
    bar.querySelector('#kmt-prev').onclick = function () { step(-1); };
    bar.querySelector('#kmt-next').onclick = function () { step(1); };

    /* ---- the type size of this view, remembered on the device ---- */
    var ZOOMS = [0.8, 0.9, 1, 1.15, 1.3, 1.5];
    var zi = 2; try { zi = Math.max(0, Math.min(ZOOMS.length - 1, Number(localStorage.getItem('kmt-zoom') || 2))); } catch (e) {}
    var applyZoom = function () { document.documentElement.style.setProperty('--kmt-zoom', ZOOMS[zi]); try { localStorage.setItem('kmt-zoom', String(zi)); } catch (e) {} };
    applyZoom();
    bar.querySelector('#kmt-zoom-in').onclick = function () { if (zi < ZOOMS.length - 1) { zi++; applyZoom(); } };
    bar.querySelector('#kmt-zoom-out').onclick = function () { if (zi > 0) { zi--; applyZoom(); } };

    /* ---- reading as oneself: own lines marked, the own name in the
       directions too, and two buttons that hop from one to the next ---- */
    var isWord = function (c) { return !!c && /[A-Za-z0-9\u00c0-\u024f]/.test(c); };
    /* An ad-hoc rehearsal: a few people sit together and work their
       scenes. Stepping, veiling and checking then follow all of them
       instead of one. The choice stays on the device - shutting the
       booklet in between does not end the rehearsal. */
    var STORE = 'kmt-adhoc';
    var known = D.people.map(function (x) { return x.b; });
    var group = [];
    try {
      var kept = JSON.parse(localStorage.getItem(STORE) || '[]');
      if (Object.prototype.toString.call(kept) === '[object Array]')
        group = kept.filter(function (b) { return known.indexOf(b) >= 0; });
    } catch (e) { group = []; }
    if (!mayAdhoc) group = [];
    var keepGroup = function () { try { localStorage.setItem(STORE, JSON.stringify(group)); } catch (e) {} };
    /* Whose lines are marked: the group if one is running, else the
       single person chosen in the sheet. */
    var activeNames = function () { return group.length ? group.slice() : (personB ? [personB] : []); };

    var markPeople = function (names) {
      // undo the previous marks
      [].forEach.call(document.querySelectorAll('main p.speech.kmt-mine'), function (p) { p.classList.remove('kmt-mine'); });
      [].forEach.call(document.querySelectorAll('main span.kmt-wrap'), function (sp) { sp.replaceWith(document.createTextNode(sp.textContent)); });
      [].forEach.call(document.querySelectorAll('.kmt-cur'), function (x) { x.classList.remove('kmt-cur'); });
      if (!names.length) return;
      [].forEach.call(document.querySelectorAll('main p.speech[data-ensemble]'), function (p) {
        if (names.indexOf(p.dataset.ensemble) >= 0) p.classList.add('kmt-mine');
      });
      /* The names in the stage directions too - whoever is in the room
         wants to see where they are spoken of. */
      var markNames = function (text) {
        var out = '', i = 0;
        for (;;) {
          var at = -1, hit = '';
          names.forEach(function (name) {
            var idx = text.indexOf(name, i);
            while (idx >= 0 && (isWord(text.charAt(idx - 1)) || isWord(text.charAt(idx + name.length))))
              idx = text.indexOf(name, idx + 1);
            if (idx >= 0 && (at < 0 || idx < at || (idx === at && name.length > hit.length))) { at = idx; hit = name; }
          });
          if (at < 0) break;
          out += esc(text.slice(i, at)) + '<mark class="kmt-me">' + esc(hit) + '</mark>';
          i = at + hit.length;
        }
        return out + esc(text.slice(i));
      };
      [].forEach.call(document.querySelectorAll('main [data-sem="regieanweisung"], main .dir'), function (d) {
        var walker = document.createTreeWalker(d, NodeFilter.SHOW_TEXT), nodes = [], n;
        while ((n = walker.nextNode()))
          if (names.some(function (name) { return n.nodeValue.indexOf(name) >= 0; })) nodes.push(n);
        nodes.forEach(function (tn) {
          var html = markNames(tn.nodeValue);
          if (html.indexOf('<mark') < 0) return;
          var span = document.createElement('span'); span.className = 'kmt-wrap'; span.innerHTML = html;
          tn.parentNode.replaceChild(span, tn);
        });
      });
    };

    /* The line above the buttons: whom the arrows follow, and while an
       ad-hoc rehearsal runs the way out of it. */
    var strip = bar.querySelector('#kmt-strip');
    var adhocBtn = bar.querySelector('#kmt-adhoc');
    var showStrip = function () {
      var names = activeNames();
      if (adhocBtn) adhocBtn.classList.toggle('on', group.length > 0);
      if (!names.length) { strip.textContent = ''; return; }
      if (!group.length) {
        strip.innerHTML = '<span class="grow">' +
          esc(T.jump_who).replace('{who}', '<span class="names">' + esc(names[0]) + '</span>') + '</span>';
        return;
      }
      strip.innerHTML = '<span class="grow"><span class="names">' + names.map(esc).join(' · ') + '</span></span>' +
        '<button type="button" id="kmt-adhoc-change">' + esc(T.adhoc_change) + '</button>' +
        '<button type="button" id="kmt-adhoc-end">' + esc(T.adhoc_end) + '</button>';
      strip.querySelector('#kmt-adhoc-change').onclick = function () { openAdhoc(); };
      strip.querySelector('#kmt-adhoc-end').onclick = function () {
        group = []; keepGroup(); refresh();
      };
    };
    /* After any change of who is followed: remark, redraw the line, and
       put the veil back if checking was on. */
    var refresh = function () {
      var was = checking;
      if (was) { unveil(); }
      markPeople(activeNames());
      showStrip();
      if (was) veilMine();
      padBar();
      if (ends) ends();
    };

    markPeople(activeNames());
    var selPerson = bar.querySelector('#kmt-person');
    if (selPerson) selPerson.onchange = function () { personB = selPerson.value; refresh(); };

    /* The two sheets. Only ever one of them open, and the dark ground
       behind closes whichever it is. */
    var sheetVeil = bar.querySelector('#kmt-sheet-veil');
    var sheetMore = bar.querySelector('#kmt-sheet-more');
    var sheetAdhoc = bar.querySelector('#kmt-sheet-adhoc');
    var closeSheets = function () {
      sheetVeil.hidden = true;
      [].forEach.call(bar.querySelectorAll('.kmt-sheet'), function (x) { x.hidden = true; });
    };
    var openSheet = function (el) { closeSheets(); sheetVeil.hidden = false; el.hidden = false; };
    sheetVeil.onclick = closeSheets;
    bar.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('[data-close]')) closeSheets();
    });
    bar.querySelector('#kmt-more').onclick = function () { openSheet(sheetMore); };

    var speechCount = function (b) {
      return document.querySelectorAll('main p.speech[data-ensemble="' + b.replace(/"/g, '\\\\"') + '"]').length;
    };
    var openAdhoc = function () {
      if (!sheetAdhoc) return;
      var rows = D.people.map(function (x) {
        var on = group.indexOf(x.b) >= 0;
        return '<label class="who-row' + (on ? ' on' : '') + '">' +
          '<input type="checkbox" value="' + esc(x.b) + '"' + (on ? ' checked' : '') + '>' +
          '<span class="nm">' + esc(x.b) + '</span>' +
          '<span class="n">' + esc(T.adhoc_speeches).replace('{n}', speechCount(x.b)) + '</span></label>';
      }).join('');
      sheetAdhoc.innerHTML = '<div class="head"><h3>' + esc(T.adhoc_title) + '</h3>' +
        '<button type="button" data-close="1" aria-label="' + esc(T.close) + '">✕</button></div>' +
        '<div class="slbl">' + esc(T.adhoc_what) + '</div>' +
        '<div class="who-list">' + rows + '</div>' +
        '<div class="pair"><span class="slbl" id="kmt-adhoc-n"></span>' +
        '<button type="button" class="go" id="kmt-adhoc-go">' + esc(T.adhoc_start) + '</button></div>';
      var boxes = [].slice.call(sheetAdhoc.querySelectorAll('input[type=checkbox]'));
      var tell = function () {
        var n = boxes.filter(function (b) { return b.checked; }).length;
        sheetAdhoc.querySelector('#kmt-adhoc-n').textContent =
          n ? T.adhoc_chosen.replace('{n}', n) : T.adhoc_none;
      };
      boxes.forEach(function (b) {
        b.onchange = function () { b.parentNode.classList.toggle('on', b.checked); tell(); };
      });
      tell();
      sheetAdhoc.querySelector('#kmt-adhoc-go').onclick = function () {
        group = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; });
        keepGroup(); closeSheets(); refresh();
      };
      openSheet(sheetAdhoc);
    };
    if (adhocBtn) adhocBtn.onclick = function () { openAdhoc(); };
    showStrip();

    /* ---- the tick beside a passage: this one sits.

       One tick per passage of the part book (several speeches can
       belong to one), shown where the viewer may set it: on one's own
       lines, and on everybody's for the director and the assistant.
       It is kept with the project, so it is there on the next device
       as well. ---- */
    /* Sitzt die Stelle? Zwei Wege führen dahin: der Haken daneben und
       ein "kann ich" beim Abprüfen. Angezeigt wird beides gleich, als
       grüner Balken an der Zeile. */
    var sitzt = function (name, key) {
      return !!(D.kann[name] || {})[key] || (D.known[name] || []).indexOf(key) >= 0;
    };
    var kannSetzen = function (head, key, name, an, kasten) {
      var body = 'key=' + encodeURIComponent(key) + '&kann=' + (an ? '1' : '0') + '&fuer=' + encodeURIComponent(name);
      fetch('/theater/mit/heft', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: body })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r.ok) { if (kasten) kasten.checked = !an; alert(T.failed); return; }
          (D.kann[name] = D.kann[name] || {})[key] = !!r.kann;
          if (!r.kann) {
            delete D.kann[name][key];
            // ein "kann ich" vom Abprüfen würde den Balken sonst stehen lassen
            D.known[name] = (D.known[name] || []).filter(function (k) { return k !== key; });
          }
          kann();
        })
        .catch(function () { if (kasten) kasten.checked = !an; alert(T.failed); });
    };
    var haken = function () {
      if (!D.me) return;
      var gesehen = {};
      [].forEach.call(document.querySelectorAll('main p.speech[data-nr][data-ensemble]'), function (p) {
        var name = p.dataset.ensemble, schluessel = D.keys[name];
        if (!schluessel) return;                       // nicht meine Sache
        var key = schluessel[p.dataset.nr];
        if (!key || gesehen[name + '|' + key]) return; // je Passage einer
        gesehen[name + '|' + key] = true;
        if (p.querySelector('.kmt-haken')) return;
        var an = sitzt(name, key);
        var l = document.createElement('label');
        l.className = 'kmt-haken';
        l.title = name === (D.me && D.me.b) ? T.kann : T.kann_fuer.replace('#', name);
        l.innerHTML = '<input type="checkbox"' + (an ? ' checked' : '') + '>';
        var kasten = l.firstChild;
        kasten.setAttribute('aria-label', l.title);
        kasten.addEventListener('click', function (e) { e.stopPropagation(); });
        kasten.addEventListener('change', function () { kannSetzen(p, key, name, kasten.checked, kasten); });
        p.insertBefore(l, p.firstChild);
      });
      kann();
    };

    /* ---- checking: the chosen person's lines veiled. A tap shows the
       initials, another the words; then a tick or a cross records the
       line for that person as the part book would. A speech and its
       continuation paragraphs are one unit. ---- */
    var checking = false;
    var chkBtn = bar.querySelector('#kmt-check');
    var hintEl = document.querySelector('.kmt-hint');
    var firstLetters = function (text) {
      return text.replace(/[\\p{L}\\p{N}\\u2019']+/gu, function (w) { return w.charAt(0) + '\\u00b7'.repeat(Math.min(w.length - 1, 6)); });
    };
    /* Die Anfangsbuchstaben-Stufe: alles zu Buchstaben eindampfen, nur
       die Regieanweisungen in Klammern bleiben, wie sie sind. */
    var DIR = '.dir, .kmt-dir, [data-sem="regieanweisung"]';
    var hinweisHtml = function (tx) {
      var k = tx.cloneNode(true), nodes = [], n;
      var w = document.createTreeWalker(k, NodeFilter.SHOW_TEXT);
      while ((n = w.nextNode())) nodes.push(n);
      nodes.forEach(function (t) {
        var e = t.parentNode;
        if (e && e.closest && e.closest(DIR)) return;
        t.nodeValue = firstLetters(t.nodeValue);
      });
      return k.innerHTML;
    };
    /* Whose line is this? Its own speaker - with several people in the
       room every speech is recorded for the one who says it. Only
       where a key exists is a tick offered, and the server hands out
       keys for oneself, or for everybody to the director. */
    var whoOf = function (head) {
      return (head && head.dataset && head.dataset.ensemble) || (selPerson ? selPerson.value : personB);
    };
    var headOf = function (p) {
      var q = p;
      while (q && !q.dataset.nr && q.classList.contains('cont')) q = q.previousElementSibling;
      return q && q.classList.contains('kmt-veiled') ? q : p;
    };
    var unitOf = function (head) {
      var us = [head], q = head.nextElementSibling;
      while (q && q.classList.contains('cont') && q.classList.contains('kmt-veiled')) { us.push(q); q = q.nextElementSibling; }
      return us;
    };
    var paint = function (head, state) {
      var unit = unitOf(head), last = unit[unit.length - 1];
      unit.forEach(function (p) {
        p.classList.remove('kmt-s0', 'kmt-s1', 'kmt-s2'); p.classList.add('kmt-s' + state);
        var ph = p.querySelector('.kmt-veil-ph'), tx = p.querySelector('.kmt-text');
        if (ph && tx) ph.innerHTML = state === 1 ? hinweisHtml(tx) : '';
      });
      var ui = last.querySelector('.kmt-check-ui'); if (ui) ui.parentNode.removeChild(ui);
      var name = whoOf(head), key = (D.keys[name] || {})[head.dataset.nr];
      if (state === 2 && key && D.me) {
        ui = document.createElement('span'); ui.className = 'kmt-check-ui';
        ui.innerHTML = '<button type="button" class="ok">\u2713 ' + esc(T.check_ok) + '</button><button type="button" class="no">\u2717 ' + esc(T.check_no) + '</button>';
        ui.querySelector('.ok').onclick = function (e) { e.stopPropagation(); record(head, key, 'kann'); };
        ui.querySelector('.no').onclick = function (e) { e.stopPropagation(); record(head, key, 'nochmal'); };
        last.appendChild(ui);
      }
    };
    var stepBadge = function (head) {
      var name = whoOf(head), key = (D.keys[name] || {})[head.dataset.nr];
      var old = head.querySelector('.kmt-step'); if (old) old.parentNode.removeChild(old);
      var s = key != null && D.steps[name] ? D.steps[name][key] : null;
      if (s == null) return;
      var b = document.createElement('span'); b.className = 'kmt-step'; b.textContent = esc(T.check_step).replace('{s}', s);
      var who = head.querySelector('.who'); if (who) who.appendChild(b);
    };
    var record = function (head, key, rating) {
      var name = whoOf(head);
      var body = 'key=' + encodeURIComponent(key) + '&antwort=' + rating + '&fuer=' + encodeURIComponent(name);
      fetch('/theater/mit/heft', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: body })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r.ok) { alert(T.failed); return; }
          (D.steps[name] = D.steps[name] || {})[key] = r.rec.s;
          var known = (D.known[name] = (D.known[name] || []).filter(function (k) { return k !== key; }));
          if (rating === 'kann') known.push(key);
          else delete (D.kann[name] || {})[key];   // "nochmal" nimmt auch den Haken zurück
          kann();
          var unit = unitOf(head);
          unit.forEach(function (p) { p.classList.remove('kmt-ok', 'kmt-no'); p.classList.add(rating === 'kann' ? 'kmt-ok' : 'kmt-no'); });
          var ui = unit[unit.length - 1].querySelector('.kmt-check-ui'); if (ui) ui.parentNode.removeChild(ui);
          stepBadge(head);
        })
        .catch(function () { alert(T.failed); });
    };
    /* For the director: the lines whose last answer was "I know it" -
       in checking here or in the speaker's own part book - get a green
       bar, continuation paragraphs along with their speech. */
    var kann = function () {
      [].forEach.call(document.querySelectorAll('main p.speech[data-ensemble]'), function (p) {
        var head = p;
        while (head && !head.dataset.nr && head.classList.contains('cont')) head = head.previousElementSibling;
        var b = p.dataset.ensemble, key = head && head.dataset.nr ? (D.keys[b] || {})[head.dataset.nr] : null;
        p.classList.toggle('kmt-kann', key != null && sitzt(b, key));
        var kasten = p.querySelector('.kmt-haken input');
        if (kasten && key != null) kasten.checked = sitzt(b, key);
      });
    };
    haken();
    /* Not "veil": that is the comment dialog's backdrop element, a few
       hundred lines up and in this same scope. Naming a function the
       same overwrote it, so close() - which every open() calls first -
       read parentNode off a function and threw. The comment box has
       been unreachable ever since, by double click as by long press. */
    var veilMine = function () {
      [].forEach.call(document.querySelectorAll('main p.speech.kmt-mine'), function (p) {
        if (p.classList.contains('kmt-veiled')) return;
        var span = document.createElement('span'); span.className = 'kmt-text';
        var who = null, haken = null, rest = [];
        [].slice.call(p.childNodes).forEach(function (n) {
          if (n.nodeType === 1 && n.classList.contains('who')) { who = n; return; }
          // der Haken gehoert nicht unter die Decke
          if (n.nodeType === 1 && n.classList.contains('kmt-haken')) { haken = n; return; }
          if (n.nodeType === 1 && n.classList.contains('kmt-badge')) { rest.push(n); return; }
          span.appendChild(n);
        });
        /* Was in Klammern steht, ist Anweisung - auch wenn es im
           Original nicht kursiv gesetzt war. Das bleibt lesbar. */
        (function (wurzel) {
          var nodes = [], n, w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
          while ((n = w.nextNode())) nodes.push(n);
          nodes.forEach(function (t) {
            if (t.parentNode.closest && t.parentNode.closest(DIR)) return;
            // inside this template literal a backslash must be doubled, or the
            // page gets /([^()]*)/ - which matches everything and, split with
            // two groups, repeated every speech
            if (!/\\([^()]*\\)/.test(t.nodeValue)) return;
            var teile = t.nodeValue.split(/(\\([^()]*\\))/), frag = document.createDocumentFragment();
            teile.forEach(function (teil) {
              if (!teil) return;
              if (teil.charAt(0) === '(' && teil.charAt(teil.length - 1) === ')') {
                var d = document.createElement('span'); d.className = 'kmt-dir'; d.textContent = teil;
                frag.appendChild(d);
              } else frag.appendChild(document.createTextNode(teil));
            });
            t.parentNode.replaceChild(frag, t);
          });
        })(span);
        var ph = document.createElement('span'); ph.className = 'kmt-veil-ph';
        p.innerHTML = '';
        if (haken) p.appendChild(haken);
        if (who) { p.appendChild(who); p.appendChild(document.createTextNode(' ')); }
        p.appendChild(ph); p.appendChild(span);
        rest.forEach(function (n) { p.appendChild(n); });
        p.classList.add('kmt-veiled');
      });
      [].forEach.call(document.querySelectorAll('main p.speech.kmt-veiled'), function (p) {
        if (headOf(p) === p) { p.dataset.kmtState = '0'; paint(p, 0); stepBadge(p); }
      });
    };
    var unveil = function () {
      [].forEach.call(document.querySelectorAll('main p.speech.kmt-veiled'), function (p) {
        var span = p.querySelector('.kmt-text');
        [].forEach.call(p.querySelectorAll('.kmt-veil-ph, .kmt-check-ui, .kmt-step'), function (x) { x.parentNode.removeChild(x); });
        [].forEach.call(p.querySelectorAll('span.kmt-dir'), function (d) { d.replaceWith(document.createTextNode(d.textContent)); });
        if (span) { while (span.firstChild) p.insertBefore(span.firstChild, span); p.removeChild(span); }
        p.classList.remove('kmt-veiled', 'kmt-s0', 'kmt-s1', 'kmt-s2', 'kmt-ok', 'kmt-no');
        delete p.dataset.kmtState;
      });
    };
    var setChecking = function (on) {
      checking = on;
      if (chkBtn) chkBtn.classList.toggle('on', on);
      if (on) { veilMine(); if (!hintEl) { hintEl = document.createElement('div'); hintEl.className = 'kmt-hint'; document.body.appendChild(hintEl); } hintEl.textContent = T.check_hint; }
      else { unveil(); if (hintEl) { if (D.me) hintEl.textContent = HINT; else { hintEl.parentNode.removeChild(hintEl); hintEl = null; } } }
    };
    if (chkBtn) chkBtn.onclick = function () { setChecking(!checking); };
    document.addEventListener('click', function (e) {
      if (!checking || !e.target.closest) return;
      if (e.target.closest('button, .kmt-badge, .kmt-veil, .kmt-bar')) return;
      var p = e.target.closest('main p.speech.kmt-veiled'); if (!p) return;
      var head = headOf(p);
      var next = (Number(head.dataset.kmtState || 0) + 1) % 3;
      head.dataset.kmtState = String(next);
      paint(head, next);
    });
    /* At the first (or the last) line of whoever is followed there is
       nowhere to go: the arrow dims, and a tap says so instead of
       silently doing nothing. */
    var MINE = 'p.speech.kmt-mine';
    var mePrev = bar.querySelector('#kmt-me-prev'), meNext = bar.querySelector('#kmt-me-next');
    var ends = function () {
      var any = !!document.querySelector(MINE);
      mePrev.classList.toggle('kmt-end', any && !findStep(-1, MINE));
      meNext.classList.toggle('kmt-end', any && !findStep(1, MINE));
    };
    var queued = false;
    window.addEventListener('scroll', function () {
      if (queued) return; queued = true;
      requestAnimationFrame(function () { queued = false; ends(); });
    }, { passive: true });
    var toast = null, toastTimer = null;
    var say = function (text) {
      if (!toast) { toast = document.createElement('div'); toast.className = 'kmt-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
      toast.textContent = text;
      toast.style.bottom = (window.innerWidth <= 700 ? bar.offsetHeight + 8 : 12) + 'px';
      toast.hidden = false;
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { toast.hidden = true; }, 2500);
    };
    var arrow = function (dir, text) {
      return function () {
        if (!step(dir, MINE) && document.querySelector(MINE)) say(text.replace('{who}', activeNames().join(', ')));
        ends();
      };
    };
    mePrev.onclick = arrow(-1, T.first_mine);
    meNext.onclick = arrow(1, T.last_mine);

    /* ---- go to a page: the page marks the tool sets ("Seite ca. N").
       A number between two marks goes to the one before it; without
       marks the button keeps its place but does nothing. ---- */
    var gotoBtn = bar.querySelector('#kmt-goto'), sheetGoto = bar.querySelector('#kmt-sheet-goto');
    var marks = [].slice.call(document.querySelectorAll('main .seite[data-seite]'));
    if (!marks.length) gotoBtn.style.visibility = 'hidden';
    var gotoNr = bar.querySelector('#kmt-goto-nr');
    gotoBtn.onclick = function () {
      var first = Number(marks[0].getAttribute('data-seite')), last = Number(marks[marks.length - 1].getAttribute('data-seite'));
      bar.querySelector('#kmt-goto-range').textContent = T.goto_range.replace('{a}', first).replace('{b}', last);
      gotoNr.placeholder = first + '\u2013' + last;
      gotoNr.value = '';
      openSheet(sheetGoto);
      gotoNr.focus();
    };
    bar.querySelector('#kmt-goto-form').onsubmit = function (e) {
      e.preventDefault();
      var n = parseInt(String(gotoNr.value).replace(/[^0-9]/g, ''), 10);
      if (!n) { gotoNr.focus(); return; }
      var hit = marks[0];
      marks.forEach(function (m) { if (Number(m.getAttribute('data-seite')) <= n) hit = m; });
      gotoNr.blur();
      closeSheets();
      hit.scrollIntoView({ block: 'start' });
      var r = bar.getBoundingClientRect();
      if (r.top < 40) window.scrollBy(0, -(r.bottom + 8));
      say(T.goto_done.replace('{n}', hit.getAttribute('data-seite')));
    };
    /* ---- props: the one picked is marked wherever its words appear,
       in lines and directions; a strip at the top of the screen shows
       it, steps back and forward through it and ends the mode. The
       choice stays on the device. ---- */
    if (D.props.length) (function () {
      var PROP = 'kmt-prop', MARK = 'mark.kmt-prop', current = null;
      var main = document.querySelector('main') || document.body;
      var unmark = function () {
        [].forEach.call(document.querySelectorAll(MARK), function (m) {
          var parent = m.parentNode;
          while (m.firstChild) parent.insertBefore(m.firstChild, m);
          parent.removeChild(m); parent.normalize();
        });
      };
      // the stretches of a text that a word left out covers
      var blocked = function (low, except) {
        var out = [];
        (except || []).forEach(function (w) { for (var k = low.indexOf(w); k >= 0; k = low.indexOf(w, k + 1)) out.push([k, k + w.length]); });
        return out;
      };
      var mark = function (terms, except) {
        var walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
          var el = n.parentNode;
          if (!el || el.closest('script, style, .kmt-badge, .kmt-check-ui, .kmt-veil-ph, .kmt-haken, .kmt-bar')) return NodeFilter.FILTER_REJECT;
          var low = n.nodeValue.toLowerCase();
          return terms.some(function (w) { return low.indexOf(w) >= 0; }) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        } });
        var nodes = [], n;
        while ((n = walker.nextNode())) nodes.push(n);
        nodes.forEach(function (tn) {
          var text = tn.nodeValue, low = text.toLowerCase(), frag = document.createDocumentFragment(), i = 0;
          var off = blocked(low, except), from = 0;
          for (;;) {
            var at = -1, len = 0;
            terms.forEach(function (w) { var k = low.indexOf(w, from); if (k >= 0 && (at < 0 || k < at || (k === at && w.length > len))) { at = k; len = w.length; } });
            if (at < 0) break;
            if (off.some(function (r) { return at < r[1] && at + len > r[0]; })) { from = at + 1; continue; }
            if (at > i) frag.appendChild(document.createTextNode(text.slice(i, at)));
            var m = document.createElement('mark'); m.className = 'kmt-prop'; m.textContent = text.slice(at, at + len);
            frag.appendChild(m); i = from = at + len;
          }
          if (i < text.length) frag.appendChild(document.createTextNode(text.slice(i)));
          tn.parentNode.replaceChild(frag, tn);
        });
      };
      // how many paragraphs name it, for the list
      var places = function (prop) {
        return [].filter.call(main.querySelectorAll('p, li, td'), function (el) {
          if (el.querySelector('p')) return false;
          var low = el.textContent.toLowerCase();
          (prop.except || []).forEach(function (w) { low = low.split(w).join(' '); });
          return prop.terms.some(function (w) { return low.indexOf(w) >= 0; });
        }).length;
      };
      var top = document.createElement('div'); top.className = 'kmt-propbar'; top.hidden = true;
      top.innerHTML = '<span class="ic" id="kmt-prop-ic"></span><span class="nm" id="kmt-prop-nm"></span>' +
        '<button type="button" id="kmt-prop-prev" title="' + esc(T.prop_prev) + '" aria-label="' + esc(T.prop_prev) + '">◀</button>' +
        '<button type="button" id="kmt-prop-next" title="' + esc(T.prop_next) + '" aria-label="' + esc(T.prop_next) + '">▶</button>' +
        '<button type="button" class="x" id="kmt-prop-end" title="' + esc(T.prop_end) + '" aria-label="' + esc(T.prop_end) + '">✕</button>';
      document.body.appendChild(top);
      // on a desk the bar is at the top already: the strip goes below it
      var placeTop = function () {
        var desk = window.innerWidth > 700;
        top.style.top = desk ? bar.offsetHeight + 'px' : '0px';
        document.body.style.paddingTop = current ? ((desk ? bar.offsetHeight : 0) + top.offsetHeight + 8) + 'px' : '';
      };
      window.addEventListener('resize', placeTop);
      var apply = function () {
        unmark();
        if (!current) { top.hidden = true; placeTop(); return; }
        mark(current.terms, current.except);
        top.querySelector('#kmt-prop-ic').textContent = current.icon || '•';
        top.querySelector('#kmt-prop-nm').textContent = current.name;
        top.hidden = false; placeTop();
      };
      var choose = function (prop, jump) {
        current = prop;
        try { if (prop) localStorage.setItem(PROP, prop.id); else localStorage.removeItem(PROP); } catch (e) {}
        apply();
        if (prop && jump && !step(1, MARK) && !step(-1, MARK)) say(T.prop_none);
      };
      // whoever's lines are remarked, the prop marks come back after
      var plainRefresh = refresh;
      refresh = function () { plainRefresh(); if (current) apply(); };
      var sheetProps = bar.querySelector('#kmt-sheet-props'), listEl = bar.querySelector('#kmt-prop-list');
      bar.querySelector('#kmt-props').onclick = function () {
        var counts = {}; unmark();
        D.props.forEach(function (x) { counts[x.id] = places(x); });
        if (current) mark(current.terms, current.except);
        listEl.innerHTML = D.props.map(function (x) {
          return '<div class="who-row' + (current && current.id === x.id ? ' on' : '') + '" data-prop="' + esc(x.id) + '" role="button" tabindex="0">' +
            '<span class="pic">' + esc(x.icon || '•') + '</span><span class="nm">' + esc(x.name) + '</span>' +
            '<span class="n">' + esc(T.prop_places.replace('{n}', counts[x.id])) + '</span></div>';
        }).join('');
        openSheet(sheetProps);
      };
      listEl.addEventListener('click', function (e) {
        var row = e.target.closest('[data-prop]'); if (!row) return;
        var prop = D.props.filter(function (x) { return x.id === row.dataset.prop; })[0];
        closeSheets(); choose(prop || null, true);
      });
      top.querySelector('#kmt-prop-prev').onclick = function () { if (!step(-1, MARK)) say(T.prop_first.replace('{name}', current.name)); };
      top.querySelector('#kmt-prop-next').onclick = function () { if (!step(1, MARK)) say(T.prop_last.replace('{name}', current.name)); };
      top.querySelector('#kmt-prop-end').onclick = function () {
        [].forEach.call(document.querySelectorAll('.kmt-cur'), function (x) { x.classList.remove('kmt-cur'); });
        choose(null);
      };
      var kept = null; try { kept = localStorage.getItem(PROP); } catch (e) {}
      if (kept) choose(D.props.filter(function (x) { return x.id === kept; })[0] || null, false);
    })();

    ends();
    var oldBadge = badge;
    badge = function (nr) { oldBadge(nr); count(); };
  });
  </script>`;
}

/* ---------- the comments page for the director ---------- */
const docName = (d) => t(d === 'rolle' ? 'cmt.doc_rolle' : d === 'probenplan' ? 'cmt.doc_probenplan' : 'cmt.doc_gesamt');
const commentLink = (p, c) => p.druck_token
  ? `/theater/druck/${h(p.druck_token)}/gesamt?ich=${encodeURIComponent(c.wer)}#nr-${encodeURIComponent(c.nr)}` : '#';

function commentsPage(p, m) {
  const all = [...(p.kommentare || [])].sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const nameOf = (b) => (p.personen || []).find(x => x.b === b)?.name || b;
  const item = (c) => `<div class="box cmt${c.frage && !c.erledigt ? ' important' : ''}">
      <div class="small muted">${h(nameOf(c.wer))} \u00b7 ${h(L.date(c.datum, { dateStyle: 'medium', timeStyle: 'short' }))}
        \u00b7 ${docName(c.dokument)} \u00b7 <a href="${commentLink(p, c)}">${
        t('cmt.at', { nr: h(String(c.nr)) })}</a>
        ${c.frage ? `\u00b7 <span class="open">${t('cmt.question')}</span>` : ''}
        ${c.erledigt ? `\u00b7 <span style="color:var(--good)">${t('cmt.done')}</span>` : ''}</div>
      ${c.auszug ? `<div class="small muted"><i>${h(c.auszug)}</i></div>` : ''}
      <p style="margin:.4rem 0">${h(c.text).replace(/\n/g, '<br>')}</p>
      ${c.antwort ? `<div class="answer"><div class="small muted">${t('cmt.answer')} \u00b7 ${h(c.antwort.wer || '')} \u00b7 ${
        h(L.date(c.antwort.datum, { dateStyle: 'medium', timeStyle: 'short' }))}</div>${h(c.antwort.text).replace(/\n/g, '<br>')}</div>` : ''}
      ${actionForm('/theater/kommentare', 'antwort', { id: c.id },
        `<input type="text" name="text" value="${h(c.antwort?.text || '')}" placeholder="${h(t('cmt.answer_hint'))}">
         <button class="quiet mini" type="submit">${h(t('cmt.answer_save'))}</button>`)}
      <div style="margin-top:.3rem">
        ${actionForm('/theater/kommentare', 'erledigt', { id: c.id },
          '<button class="quiet mini" type="submit">' + h(t(c.erledigt ? 'cmt.reopen' : 'cmt.done_mark')) + '</button>')}
        ${actionForm('/theater/kommentare', 'loeschen', { id: c.id },
          '<button class="quiet mini" type="submit">' + h(t('cmt.delete')) + '</button>',
          { confirm: t('cmt.delete_confirm') })}
      </div>
    </div>`;
  const questions = all.filter(c => c.frage && !c.erledigt);
  const rest = all.filter(c => !(c.frage && !c.erledigt));
  return page({ title: t('cmt.title'), nav: navDirector(p), body: `
    <p class="eyebrow">${h(p.titel)}</p><h1>${t('cmt.title')}</h1>
    ${notice(m)}
    <p class="muted">${t('cmt.what')}</p>
    <h2>${t('cmt.questions')} (${questions.length})</h2>
    ${questions.length ? questions.map(item).join('') : `<p class="small muted">${t('cmt.no_questions')}</p>`}
    <h2>${t('cmt.all')} (${rest.length})</h2>
    ${rest.length ? rest.map(item).join('') : `<p class="small muted">${t('cmt.none')}</p>`}` });
}

/* ---------- props: what the document view can follow ---------- */
const PROP_ICONS = ['\u{1F41F}', '\u{1F943}', '\u{1F4E6}', '\u{1F45C}', '\u{1F37E}', '\u{1F377}', '☎️', '\u{1F4F0}',
  '\u{1F511}', '\u{1F339}', '\u{1F56F}️', '☂️', '\u{1F3A9}', '\u{1F4BC}', '\u{1F9FA}', '\u{1F4C4}'];
function propsPage(p, m) {
  const list = p.requisiten || [];
  const icons = (target) => `<span class="prop-icons">${PROP_ICONS.map(i =>
    `<button type="button" class="quiet mini" onclick="this.closest('form').querySelector('[name=icon]').value='${i}'">${i}</button>`).join('')}</span>`;
  const fields = (x, id) => `
      <div class="row prop-row">
        <div class="prop-ic"><label for="icon-${id}">${t('prop.icon')}</label>
          <input type="text" id="icon-${id}" name="icon" value="${h(x?.icon || '')}" maxlength="12" autocomplete="off"></div>
        <div><label for="name-${id}">${t('prop.name')}</label>
          <input type="text" id="name-${id}" name="name" value="${h(x?.name || '')}" maxlength="60" required></div>
        <div><label for="wort-${id}">${t('prop.words')}</label>
          <input type="text" id="wort-${id}" name="wort" value="${h(x?.wort || '')}" maxlength="200" placeholder="${h(t('prop.words_ph'))}"></div>
      </div>${icons()}`;
  const item = (x) => {
    const n = p.skript ? placesOf(p.skript, x) : null;
    return `<div class="box prop">
      <div class="prop-head"><span class="prop-big">${h(x.icon || '•')}</span><b>${h(x.name)}</b>${
        n == null ? '' : `<span class="small muted">${t('prop.places', { n })}</span>`}</div>
      ${actionForm('/theater/requisiten', 'aendern', { id: x.id }, fields(x, x.id) +
        `<button type="submit" class="mini">${h(t('common.save'))}</button>`, { cssClass: 'block' })}
      ${actionForm('/theater/requisiten', 'loeschen', { id: x.id },
        `<button type="submit" class="quiet mini">${h(t('prop.delete'))}</button>`, { confirm: t('prop.delete_confirm', { name: x.name }) })}
    </div>`;
  };
  return page({ title: t('prop.title'), nav: navDirector(p), body: `
    <p class="eyebrow">${h(p.titel)}</p><h1>${t('prop.title')}</h1>
    ${notice(m)}
    <p class="muted">${t('prop.what')}</p>
    ${list.map(item).join('') || `<p class="small muted">${t('prop.none')}</p>`}
    <h2>${t('prop.new')}</h2>
    <div class="box">${actionForm('/theater/requisiten', 'neu', {}, fields(null, 'neu') +
      `<button type="submit">${h(t('prop.add'))}</button>`, { cssClass: 'block' })}</div>` });
}

/* ---------- a member's own comments, with the director's answers ---------- */
function myCommentsPage(project, person, m) {
  const mine = [...(project.kommentare || [])].filter(c => c.wer === person.b)
    .sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  const item = (c) => `<div class="box cmt">
      <div class="small muted">${h(L.date(c.datum, { dateStyle: 'medium', timeStyle: 'short' }))}
        \u00b7 ${docName(c.dokument)} \u00b7 <a href="${commentLink(project, c)}">${
        t('cmt.at', { nr: h(String(c.nr)) })}</a>
        ${c.frage ? `\u00b7 <span class="open">${t('cmt.question')}</span>` : ''}
        ${c.erledigt ? `\u00b7 <span style="color:var(--good)">${t('cmt.done')}</span>` : ''}</div>
      ${c.auszug ? `<div class="small muted"><i>${h(c.auszug)}</i></div>` : ''}
      <p style="margin:.4rem 0">${h(c.text).replace(/\n/g, '<br>')}</p>
      ${c.antwort ? `<div class="answer"><div class="small muted">${t('cmt.answer')} \u00b7 ${h(c.antwort.wer || '')} \u00b7 ${
        h(L.date(c.antwort.datum, { dateStyle: 'medium', timeStyle: 'short' }))}</div>${h(c.antwort.text).replace(/\n/g, '<br>')}</div>` : ''}
    </div>`;
  return page({ title: t('mcmt.title'), nav: navMember(project, person), tabbar: memberTabbar(project, person), narrow: true, body: `
    <p class="eyebrow">${h(project.titel)}</p><h1>${t('mcmt.title')}</h1>
    ${notice(m)}
    <p class="muted">${t('mcmt.what')}</p>
    ${mine.length ? mine.map(item).join('') : `<p class="small muted">${t('mcmt.none')}</p>`}` });
}

/* The error page is given keys, not sentences - it is called from
   everywhere, including places that know no language. */
const errorPage = (titelSchluessel, textSchluessel, werte) => page({
  title: t(titelSchluessel), narrow: true,
  body: `<p class="eyebrow">${t('common.error')}</p>
           <h1>${t(titelSchluessel)}</h1>
           <p class="muted">${t(textSchluessel, werte)}</p>
           <a class="btn quiet" href="/theater">${h(t('common.back'))}</a>` });

  return { backBar, switchPage, castPage, printPage, docsPage, errorPage, audiobookPage,
           myTimesPage, companyPage, myDatesPage, memberPage, pickNamePage,
           passagesPage, projectPage, uploadPage, entryPage, datesPage, aboutPage,
           adminLoginPage, adminPage, versionPage, docExtras, commentsPage, propsPage, myCommentsPage, bookPage,
           settingsPage, playPage, offlinePage, rehearsalMessage, freeLabel,
           noticeText: (m) => !m ? '' : m.key ? t(m.key, m.values) : h(m.text) };
}
