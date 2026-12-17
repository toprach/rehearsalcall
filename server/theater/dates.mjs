/* ---------------------------------------------------------------------
   Proposing dates.

   Everyone enters when they are generally free (weekday and time) and
   when they are not (blocked periods, a holiday say). From that follows,
   for every evening, who can come. A rehearsal fits an evening when its
   whole cast can.

   Dates are given out by scarcity: the rehearsal with the fewest
   possible evenings first. Otherwise the pairs, which are easy to
   schedule, take exactly the evenings that were the only ones on which
   the big scene would have been possible.

   Day names are not built here. The page knows the visitor's language
   and formats them with Intl; this module returns the weekday number.
   --------------------------------------------------------------------- */

const asDate = s => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
const asMinutes = s => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const twoDigits = n => String(n).padStart(2, '0');
export const isoDate = d =>
  `${d.getFullYear()}-${twoDigits(d.getMonth() + 1)}-${twoDigits(d.getDate())}`;

/* Can this person make that evening, and if so, in what window?

   Entries are per calendar day. Older entries by weekday are still read,
   so that nothing is lost.                                            */
function windowOn(entry, date) {
  if (!entry) return null;
  const iso = isoDate(date);

  if (entry.tage) {
    const t = entry.tage[iso];
    if (!t || t.nein) return null;
    const a = asMinutes(t.von), b = asMinutes(t.bis);
    return (a == null || b == null || b <= a) ? null : { from: a, to: b };
  }

  for (const s of entry.sperren || []) {
    const from = s.von || '0000-01-01', to = s.bis || '9999-12-31';
    if (iso >= from && iso <= to) return null;
  }
  const day = date.getDay();
  let from = null, to = null;
  for (const w of entry.wochentage || []) {
    if (Number(w.tag) !== day) continue;
    const a = asMinutes(w.von), b = asMinutes(w.bis);
    if (a == null || b == null || b <= a) continue;
    if (from == null || a < from) from = a;
    if (to == null || b > to) to = b;
  }
  return from == null ? null : { from, to };
}

/* The rehearsal period. The director sets how long rehearsing goes on -
   usually up to the dress rehearsal. Without a setting we take three
   months.

   It starts today. This evening is still an evening: a company that
   decides at noon to meet tonight would otherwise find today missing
   from the calendar, and a rehearsal fixed for today would drop out of
   the proposals although it has not been held yet.                    */
export function period(project) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  // The director may push the start out - rehearsals begin after the
  // casting is done, say - but never behind today.
  const from = asDate(project?.einstellungen?.von);
  if (from && from > start) { start.setTime(from.getTime()); }

  let end = asDate(project?.einstellungen?.bis);
  if (!end || end <= start) {
    end = new Date(start);
    end.setMonth(end.getMonth() + 3);
  }
  // Very long periods bring nothing and make the page heavy.
  const limit = new Date(start);
  limit.setMonth(limit.getMonth() + 12);
  if (end > limit) end = limit;
  return { start, end };
}

/* The performances read from the company's page (shows.mjs), by day. */
export const showsOf = project => new Map((project?.auffuehrungen?.liste || [])
  .filter(x => x && /^\d{4}-\d{2}-\d{2}$/.test(x.iso)).map(x => [x.iso, x]));

/* Dates in the theatre that are not rehearsals: set building and
   technical work (art 'buehne'), and what else goes on in the house
   (art 'sonstiges') - another company on the stage, a concert. The
   director enters them; everybody sees them, by day, earliest first.
   Stored as theatertermine: [{ id, art, iso, von?, bis?, text }]. */
export const VENUE_KINDS = ['buehne', 'sonstiges'];
export const venueOf = project => {
  const out = new Map();
  for (const x of project?.theatertermine || []) {
    if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x.iso || '') || !VENUE_KINDS.includes(x.art)) continue;
    if (!out.has(x.iso)) out.set(x.iso, []);
    out.get(x.iso).push(x);
  }
  for (const list of out.values()) list.sort((a, b) => (a.von || '').localeCompare(b.von || ''));
  return out;
};

/* Somebody who only follows the dates - the shared login of the stage
   crew, say: sees everything, is no part of the company, is asked
   for nothing and set for nothing. Stored as nur_info: true. */
export const onlyInformed = x => !!(x && x.nur_info);
/* Neither the directors (always there) nor those only informed are
   asked when they can or counted in an ensemble rehearsal. */
const outsideCompany = x => !!(x && (x.regie || x.nur_info));

export function calendarDays(project) {
  const { start, end } = period(project);
  // the calendar reaches the last performance, at most a year ahead
  const last = asDate([...showsOf(project).keys()].sort().pop());
  const limit = new Date(start); limit.setMonth(limit.getMonth() + 12);
  if (last && last > end && last <= limit) end.setTime(last.getTime());
  const out = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    out.push({ iso: isoDate(d), day: d.getDate(), month: d.getMonth(),
               year: d.getFullYear(), weekday: d.getDay() });
  }
  return out;
}

/* What the calendar shows: the rehearsal period, and before it every
   day back to the month of the first date ever fixed (at most a year),
   so the dates that have been can be looked at again. Only the period
   itself takes entries. */
export function displayDays(project) {
  const future = calendarDays(project);
  const first = future.length ? asDate(future[0].iso) : new Date();
  const dates = [...(project.termine || []), ...(project.verlauf || [])]
    .map(x => x && x.iso).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x || '')).sort();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  let start = dates.length ? asDate(dates[0]) : today;
  if (start > today) start = new Date(today);
  const limit = new Date(today); limit.setMonth(limit.getMonth() - 12);
  if (start < limit) start = limit;
  start = new Date(start.getFullYear(), start.getMonth(), 1);
  const out = [];
  for (const d = new Date(start); d < first; d.setDate(d.getDate() + 1))
    out.push({ iso: isoDate(d), day: d.getDate(), month: d.getMonth(), year: d.getFullYear(),
               weekday: d.getDay(), outside: true });
  return out.concat(future);
}

/* The evenings of the rehearsal period. */
/* Days the director has struck - a holiday, the hall taken. No
   rehearsal is proposed for them, whoever could. */
export const blockedOf = project =>
  new Set((project?.einstellungen?.gesperrt || []).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)));

function evenings(project) {
  const { start, end } = period(project);
  const blocked = blockedOf(project);
  const out = [];
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1))
    if (!blocked.has(isoDate(d))) out.push(new Date(d));
  return out;
}

/* How long does the rehearsal take?

   Not as long as the playing time: you stop, repeat, talk it over. As a
   rule of thumb, three times that plus a quarter of an hour for
   arriving, rounded up to a quarter of an hour, at least 45 minutes. */
export function rehearsalLength(playingMinutes) {
  const raw = Math.max(45, Math.round(Number(playingMinutes || 0) * 3 + 15));
  return Math.ceil(raw / 15) * 15;
}

/* Intersection of a group's time windows on one evening.
   Returns not-ok as soon as a single person cannot.                    */
/* The director plans by striking days, not by entering evenings: they
   count as free the whole evening on every day that is not struck.
   (Struck days never reach here - evenings() leaves them out.) */
const ALWAYS = { from: 0, to: 24 * 60 };
const windowOfPerson = (person, available, date) =>
  !person ? null : person.regie ? ALWAYS : windowOn(available?.[person.id], date);

function windowFor(group, date, available, personByShort) {
  let from = -Infinity, to = Infinity;
  const missing = [];
  for (const b of group) {
    const person = personByShort.get(b);
    const w = windowOfPerson(person, available, date);
    if (!w) { missing.push(b); continue; }
    if (w.from > from) from = w.from;
    if (w.to < to) to = w.to;
  }
  if (missing.length) return { ok: false, missing };
  return { ok: true, from, to };
}

/* Does the rehearsal still fit into the gaps of that evening?

   An evening does not belong to a single rehearsal: two people going
   through a three-minute scene do not need a whole evening. They come
   one after another.

   At the same time there is usually only one stage - so two rehearsals
   at the same time would not work even when nobody appears twice.
   Whoever has several rooms raises "buehnen".                         */
function findGap(group, window_, length, bookings, stages) {
  const candidates = [window_.from, ...bookings.map(x => x.to)]
    .filter(t => t >= window_.from && t + length <= window_.to)
    .sort((a, b) => a - b);
  for (const start of candidates) {
    const atSameTime = bookings.filter(x => start < x.to && x.from < start + length);
    if (atSameTime.length >= stages) continue;                // stage taken
    if (atSameTime.some(x => x.group.some(b => group.includes(b)))) continue;
    return { from: start, to: start + length };
  }
  return null;
}

const clock = m => `${twoDigits(Math.floor(m / 60))}:${twoDigits(m % 60)}`;

/* Who else speaks inside a rehearsal's scenes without being in its
   group? The plan lets the director read small parts ("the director
   reads x %"); these are the people read for - welcome when they can
   make it, not needed for the date. */
export function substitutesOf(structure, rehearsal) {
  const ranges = (rehearsal?.szenen || rehearsal?.scenes || [])
    .filter(z => z.nr_von != null && z.nr_bis != null).map(z => [Number(z.nr_von), Number(z.nr_bis)]);
  if (!ranges.length || !structure) return [];
  const group = new Set(rehearsal.gruppe || rehearsal.group || []);
  const count = new Map();
  const take = (e) => {
    if (!e || e.typ !== 'replik' || e.nr == null || !e.ensemble || group.has(e.ensemble)) return;
    if (!ranges.some(([a, b]) => e.nr >= a && e.nr <= b)) return;
    const c = count.get(e.ensemble) || { b: e.ensemble, speeches: 0, words: 0 };
    c.speeches++;
    c.words += String(e.text || '').split(/\s+/).filter(Boolean).length;
    count.set(e.ensemble, c);
  };
  for (const s of structure.sequenz || []) {
    if (s.typ === 'tabelle')
      for (const z of s.zeilen || []) [...(z.hinter_der_buehne || []), ...(z.auf_der_buehne || [])].forEach(take);
    else take(s);
  }
  return [...count.values()].sort((a, b) => b.speeches - a.speeches || b.words - a.words);
}

/* A rehearsal is rehearsed more than once. A fixed date that lies in
   the past moves into the history (project.verlauf), where the director
   notes afterwards how well it sits; the rehearsal is then open for the
   next date. Returns whether anything moved. */
export function archivePast(project, today = isoDate(new Date())) {
  const past = (project.termine || []).filter(t => t.bestaetigt && t.iso && t.iso < today);
  if (!past.length) return false;
  project.verlauf = project.verlauf || [];
  for (const t of past) {
    if (project.verlauf.some(v => v.probe_id === t.probe_id && v.iso === t.iso)) continue;
    project.verlauf.push({ probe_id: t.probe_id, iso: t.iso, von: t.von || '', bis: t.bis || '',
      ort: t.ort || '', gruppe: t.gruppe || [], sitzt: null, notiz: '',
      ...(t.frei ? { frei: true, zeiten: t.zeiten || {} } : {}), ...(t.inhalt ? { inhalt: t.inhalt } : {}),
      ...(t.ensemble ? { ensemble: true, antworten: t.antworten || {} } : {}) });
  }
  project.termine = project.termine.filter(t => !past.includes(t));
  return true;
}
const sameGroup = (a, b) => !a || !a.length || [...a].sort().join('+') === [...(b || [])].sort().join('+');
/* A rehearsal set by hand for one day, apart from the plan's scenes:
   the director says who comes and from when to when, each person on
   their own. The date runs from the earliest arrival to the latest
   leaving; the list of who-when goes along as its description. Stored
   in project.termine like any fixed date, with frei: true and
   zeiten: { <person>: { von, bis } }. */
export const isFree = x => !!(x && x.frei);
const firstName = x => String(x?.name || x?.b || '').trim().split(/\s+/)[0] || String(x?.b || '');
function freeOrder(project, entry) {
  const people = project.personen || [];
  const z = entry.zeiten || {};
  const list = (entry.gruppe || []).map(b => ({ b, x: people.find(p => p.b === b), z: z[b] || {} }));
  list.sort((a, c) => String(a.z.von || '').localeCompare(String(c.z.von || '')) ||
                      String(a.z.bis || '').localeCompare(String(c.z.bis || '')));
  // a first name two people share says nobody; those two keep the whole name
  const count = {};
  for (const e of list) { const f = firstName(e.x || { b: e.b }); count[f] = (count[f] || 0) + 1; }
  return list.map(e => {
    const f = firstName(e.x || { b: e.b });
    return { ...e, label: count[f] > 1 ? (e.x?.name || e.b) : f };
  });
}
// "Anna+Ben+Carla"
export const freeNames = (project, entry) => freeOrder(project, entry).map(e => e.label).join('+');
// "14" for a full hour, "14:30" otherwise
const short = hm => { const m = /^(\d{2}):(\d{2})$/.exec(hm || ''); return !m ? '' : String(Number(m[1])) + (m[2] === '00' ? '' : ':' + m[2]); };
// "Anna 14\u201317 \u00b7 Ben 15\u201316"
export const freeDetail = (project, entry, sep = ' \u00b7 ') => freeOrder(project, entry)
  .map(e => e.label + ' ' + short(e.z.von) + '\u2013' + short(e.z.bis)).join(sep);
/* The entry from what the day panel sends: times[b] = { von, bis }.
   Null when nobody or a time is off. */
export function freeEntry(project, iso, times, place, id) {
  const known = new Set((project.personen || []).map(x => x.b));
  const zeiten = {};
  for (const [b, z] of Object.entries(times || {})) {
    if (!known.has(b)) return null;
    const a = asMinutes(z?.von), c = asMinutes(z?.bis);
    if (a == null || c == null || c <= a || c > 24 * 60) return null;
    zeiten[b] = { von: z.von, bis: z.bis };
  }
  const gruppe = Object.keys(zeiten);
  if (!gruppe.length || !asDate(iso)) return null;
  const all = Object.values(zeiten);
  return { probe_id: id, frei: true, iso, gruppe, zeiten,
           von: all.map(z => z.von).sort()[0], bis: all.map(z => z.bis).sort().pop(),
           bestaetigt: true, ort: place || '' };
}

/* An ensemble rehearsal: a free rehearsal the director sets for one
   day and time, and the whole company is in it - whatever anybody gave
   for the day; there is no vote. Whoever cannot come says so ("I cannot",
   noted as antworten: { <person>: 'nein' }) and is out until they take
   it back. Who is in (gruppe, zeiten) follows from that and is set anew
   whenever it may have changed - also when the record is read, so that
   a person added to the company later is in as well. Until 30.11.2026
   members answered yes or no; a yes or no answer at all now counts as
   in, a no stays out. Stored like any free rehearsal, with ensemble: true. */
export const isEnsemble = x => !!(x && x.ensemble);
export function ensembleFill(project, entry) {
  if (!isEnsemble(entry)) return entry;
  const company = (project.personen || []).filter(x => !outsideCompany(x)).map(x => x.b);
  const nein = Object.fromEntries(Object.entries(entry.antworten || {}).filter(([b, v]) => v === 'nein' && company.includes(b)));
  const inIt = company.filter(b => !nein[b]);
  entry.antworten = nein;
  entry.gruppe = inIt;
  entry.zeiten = Object.fromEntries(inIt.map(b => [b, { von: entry.von, bis: entry.bis }]));
  return entry;
}
export function ensembleEntry(project, iso, von, bis, place, id, before = null) {
  const a = asMinutes(von), c = asMinutes(bis);
  if (a == null || c == null || c <= a || !asDate(iso)) return null;
  return ensembleFill(project, { probe_id: id, frei: true, ensemble: true, iso, von, bis, bestaetigt: true, ort: place || '',
    antworten: isEnsemble(before) ? { ...(before.antworten || {}) } : {} });
}
/* "I cannot" ('nein') or taking it back ('ja'); false when the date is
   no ensemble rehearsal, is over, or the answer is neither. */
export function answerEnsemble(project, entry, b, answer, today = isoDate(new Date())) {
  if (!isEnsemble(entry) || !entry.iso || entry.iso < today || !['ja', 'nein'].includes(answer)) return false;
  const antworten = { ...(entry.antworten || {}) };
  if (answer === 'nein') antworten[b] = 'nein'; else delete antworten[b];
  entry.antworten = antworten;
  ensembleFill(project, entry);
  return true;
}
/* A free rehearsal (not an ensemble one): somebody set for it says they
   cannot come ('nein') - their time moves from zeiten to abgesagt, so
   they are out of it - or takes that back ('ja'). The date runs on from
   the earliest to the latest of those still in it. False when the date
   is over, the person was not in it (or not out), or the answer is neither. */
export function cancelFree(entry, b, answer, today = isoDate(new Date())) {
  if (!entry?.frei || isEnsemble(entry) || !entry.iso || entry.iso < today) return false;
  const zeiten = { ...(entry.zeiten || {}) }, abgesagt = { ...(entry.abgesagt || {}) };
  if (answer === 'nein' && zeiten[b]) { abgesagt[b] = zeiten[b]; delete zeiten[b]; }
  else if (answer === 'ja' && abgesagt[b]) { zeiten[b] = abgesagt[b]; delete abgesagt[b]; }
  else return false;
  entry.zeiten = zeiten;
  entry.gruppe = Object.keys(zeiten);
  if (Object.keys(abgesagt).length) entry.abgesagt = abgesagt; else delete entry.abgesagt;
  const all = Object.values(zeiten);
  if (all.length) { entry.von = all.map(z => z.von).sort()[0]; entry.bis = all.map(z => z.bis).sort().pop(); }
  return true;
}
/* For the day panel: one's own answer, and everybody as a row - who is
   in first, then who cannot. */
const ensembleView = (project, entry, person) => {
  const c = ensembleCount(project, entry);
  const row = a => x => ({ b: x.b, name: x.name || x.b, a });
  return { ensemble: true, antwort: entry.antworten?.[person.b] || '', asked: !outsideCompany(person),
           count: { ja: c.ja.length, nein: c.nein.length, offen: 0 },
           antworten: [...c.ja.map(row('ja')), ...c.nein.map(row('nein'))] };
};
/* Who is in and who cannot: the whole company, the directors aside.
   (offen stays empty - nobody has to answer any more.) */
export function ensembleCount(project, entry) {
  const out = { ja: [], nein: [], offen: [] };
  for (const x of project.personen || []) {
    if (outsideCompany(x)) continue;
    (entry.antworten?.[x.b] === 'nein' ? out.nein : out.ja).push(x);
  }
  return out;
}

/* Who can be at a free rehearsal, for changing it afterwards: everybody
   (the directors aside) who gave time for its day, from the first to
   the last quarter hour of that time - and the people already in it, at
   least across their present time, even if their entry changed since.
   Whoever gave nothing for the day is there too, at any time of day and
   marked so (ohne): the director may have settled it on the phone. */
export function freeChoices(project, entry) {
  const d = asDate(entry.iso);
  const out = [];
  for (const x of project.personen || []) {
    if (outsideCompany(x)) continue;
    const w = d ? windowOn(project.verfuegbar?.[x.id], d) : null;
    const z = entry.zeiten?.[x.b];
    let lo = w ? Math.ceil(w.from / 15) * 15 : null, hi = w ? Math.floor(Math.min(w.to, 23 * 60 + 45) / 15) * 15 : null;
    if (z) {
      const a = asMinutes(z.von), c = asMinutes(z.bis);
      lo = lo == null ? a : Math.min(lo, a); hi = hi == null ? c : Math.max(hi, c);
    }
    let ohne = false;
    if (lo == null || hi - lo < 15) { ohne = true; lo = 6 * 60; hi = 23 * 60 + 45; }
    const nein = !!(d && project.verfuegbar?.[x.id]?.tage?.[entry.iso]?.nein);
    out.push({ b: x.b, name: x.name || x.b, lo, hi, in: !!z, ohne, nein,
               von: z ? z.von : ohne ? entry.von : clock(lo), bis: z ? z.bis : ohne ? entry.bis : clock(hi) });
  }
  return out.sort((a, c) => (a.ohne ? 1 : 0) - (c.ohne ? 1 : 0) || a.lo - c.lo || a.name.localeCompare(c.name));
}

/* One date per day. A day used to be able to hold several fixed
   rehearsals - one per rehearsal of the plan, plus free ones. Now a day
   holds one date: who comes from when to when. Several dates of a day
   become one, each person from their earliest start to their latest
   end, the plan's rehearsal ids kept as what is rehearsed; a lone date
   of the plan becomes a free one the same way. Returns whether anything
   changed. */
export function oneDatePerDay(project) {
  const plan = project.plan?.proben || [];
  const byDay = new Map();
  for (const t of project.termine || []) {
    if (!t || !t.bestaetigt || !t.iso) continue;
    if (!byDay.has(t.iso)) byDay.set(t.iso, []);
    byDay.get(t.iso).push(t);
  }
  let changed = false;
  for (const [iso, list] of byDay) {
    // an ensemble rehearsal keeps its answers: it is not merged away
    if ((list.length === 1 && list[0].frei) || list.some(isEnsemble)) continue;
    const zeiten = {}, notes = [];
    const widen = (b, von, bis) => {
      if (asMinutes(von) == null || asMinutes(bis) == null || bis <= von) return;
      const z = zeiten[b];
      zeiten[b] = !z ? { von, bis } : { von: von < z.von ? von : z.von, bis: bis > z.bis ? bis : z.bis };
    };
    for (const t of list) {
      if (t.frei) {
        for (const [b, z] of Object.entries(t.zeiten || {})) widen(b, z.von, z.bis);
        if (t.inhalt) notes.push(t.inhalt);
      } else {
        for (const b of t.gruppe || plan.find(p => p.id === t.probe_id)?.gruppe || []) widen(b, t.von, t.bis);
        notes.push(t.probe_id);
      }
    }
    if (!Object.keys(zeiten).length) continue;
    const keep = list.find(t => t.frei);
    let id = keep ? keep.probe_id : null;
    while (!id || (!keep && project.termine.some(x => x.probe_id === id)))
      id = 'F-' + Math.random().toString(16).slice(2, 8);
    const all = Object.values(zeiten);
    const merged = {
      probe_id: id, frei: true, iso, gruppe: Object.keys(zeiten), zeiten,
      von: all.map(z => z.von).sort()[0], bis: all.map(z => z.bis).sort().pop(),
      bestaetigt: true, ort: list.map(t => t.ort).find(Boolean) || '',
      ...(notes.length ? { inhalt: [...new Set(notes)].join(', ').slice(0, 300) } : {}),
      gehalten: list.map(t => t.gehalten).filter(Boolean).sort()[0] || new Date().toISOString(),
      ...(list.map(t => t.von_wem).find(Boolean) ? { von_wem: list.map(t => t.von_wem).find(Boolean) } : {}),
    };
    project.termine = project.termine.filter(t => !list.includes(t)).concat(merged);
    // what was replaced is kept in the record, so the step can be undone
    project.termine_alt = (project.termine_alt || []).concat(list.map(t => ({ ...t, ersetzt: new Date().toISOString(), durch: id })));
    changed = true;
  }
  return changed;
}

/* Each shown day for the calendar page: who has time when (minutes,
   the directors aside - they are there anyway), and the date of the
   day if there is one, as rows of who comes when. A day that is over
   takes its date from the history, where it may still be several. */
export function dayView(project, person, days) {
  const shows = showsOf(project);
  const venue = venueOf(project);
  const people = project.personen || [];
  const directors = directorsOf(project);
  const isDirector = directors.includes(person.b);
  const blocked = blockedOf(project);
  const today = isoDate(new Date());
  const plan = project.plan?.proben || [];
  const byDay = new Map();
  const add = (x, past) => { if (!x || !x.iso) return; if (!byDay.has(x.iso)) byDay.set(x.iso, []); byDay.get(x.iso).push({ x, past }); };
  for (const t of project.termine || []) if (t.bestaetigt) add(t, false);
  for (const v of project.verlauf || []) add(v, true);
  const nameOf = b => people.find(p => p.b === b)?.name || b;
  const out = {};
  for (const t of days) {
    const d = asDate(t.iso);
    if (!d) continue;
    // a day the director struck shows nobody's availability: no names, no frame, no count
    const struck = blocked.has(t.iso);
    const windows = {};
    for (const x of struck ? [] : people) {
      if (directors.includes(x.b)) continue;
      const w = windowOn(project.verfuegbar?.[x.id], d);
      if (w) windows[x.b] = [w.from, w.to];
    }
    let date = null;
    const list = byDay.get(t.iso) || [];
    if (list.length) {
      const zeiten = {};
      for (const { x } of list) {
        const pairs = x.frei ? Object.entries(x.zeiten || {})
          : (x.gruppe || plan.find(p => p.id === x.probe_id)?.gruppe || []).map(b => [b, { von: x.von, bis: x.bis }]);
        for (const [b, z] of pairs) {
          if (!z || !z.von || !z.bis) continue;
          const o = zeiten[b];
          zeiten[b] = !o ? { von: z.von, bis: z.bis } : { von: z.von < o.von ? z.von : o.von, bis: z.bis > o.bis ? z.bis : o.bis };
        }
      }
      const entry = { gruppe: Object.keys(zeiten), zeiten };
      const current = list.find(e => !e.past)?.x || null;
      const rows = Object.entries(zeiten).map(([b, z]) => ({ b, name: nameOf(b), von: z.von, bis: z.bis }))
        .sort((a, c) => a.von.localeCompare(c.von) || a.bis.localeCompare(c.bis) || a.name.localeCompare(c.name));
      date = {
        id: current ? current.probe_id : '',
        past: !current,
        names: freeNames(project, entry), detail: freeDetail(project, entry),
        von: rows.map(r => r.von).sort()[0] || list[0].x.von || '', bis: rows.map(r => r.bis).sort().pop() || list[0].x.bis || '',
        ort: list.map(e => e.x.ort).find(Boolean) || '',
        inhalt: [...new Set(list.map(e => e.x.inhalt || (e.x.frei ? '' : e.x.probe_id)).filter(Boolean))].join(', '),
        rows, withMe: isDirector || !!zeiten[person.b],
        ...(list.some(e => isEnsemble(e.x)) ? ensembleView(project, list.find(e => isEnsemble(e.x)).x, person) : {}),
        history: list.filter(e => e.past).map(e => ({ id: e.x.probe_id, sitzt: e.x.sitzt ?? null, notiz: e.x.notiz || '' })),
      };
    }
    // who said they cannot that day - the rest without a window gave nothing
    const nein = struck ? [] : people.filter(x => !directors.includes(x.b) && project.verfuegbar?.[x.id]?.tage?.[t.iso]?.nein).map(x => x.b);
    const show = shows.get(t.iso);
    const house = venue.get(t.iso);
    out[t.iso] = { past: t.iso < today, outside: !!t.outside, blocked: struck, windows, nein, date,
                   ...(show ? { show: { von: show.von, notiz: show.notiz || '' } } : {}),
                   ...(house ? { venue: house.map(x => ({ art: x.art, von: x.von || '', bis: x.bis || '', text: x.text || '' })) } : {}) };
  }
  return out;
}

export const historyOf = (project, rehearsal) => (project.verlauf || [])
  .filter(v => v.probe_id === rehearsal.id && sameGroup(v.gruppe, rehearsal.gruppe || rehearsal.group))
  .sort((a, b) => a.iso.localeCompare(b.iso));

/* ---------------------------------------------------------------------
   The main function: collect the possible evenings for every rehearsal,
   then hand out a proposal.
   --------------------------------------------------------------------- */
export function proposeDates(project) {
  const plan = project.plan;
  if (!plan || !Array.isArray(plan.proben))
    return { rehearsals: [], hint: { key: 'msg.no_plan' } };

  const personByShort = new Map();
  for (const p of project.personen || []) personByShort.set(p.b, p);

  /* The director is at every rehearsal. So a rehearsal fits an evening
     only when its cast AND the director can - and the director cannot
     be in two rehearsals at once, which is what keeps them one after
     the other on a shared evening. */
  const directors = directorsOf(project);
  const needing = (group) => [...new Set([...group, ...directors])];

  // How many rehearsals can run at once? Usually there is one stage.
  const stages = Math.max(1, Number(project.einstellungen?.buehnen || 1));
  const days = evenings(project);
  const until = period(project).end;

  // Who has entered anything at all?
  const entered = new Set(Object.keys(project.verfuegbar || {}).filter(id => {
    const v = project.verfuegbar[id] || {};
    return Object.keys(v.tage || {}).length || (v.wochentage || []).length;
  }));

  const rehearsals = plan.proben.map(pr => {
    const playing = Number(pr.minuten || 0);
    const needed = needing(pr.gruppe);
    const withoutEntry = needed.filter(b => {
      const person = personByShort.get(b);
      return !person || (!person.regie && !entered.has(person.id));
    });
    const needs = rehearsalLength(playing);
    // read for by the director: asked along when they can, never waited for
    const optional = substitutesOf(project.skript, pr)
      .filter(o => personByShort.has(o.b) && !needed.includes(o.b));
    const history = historyOf(project, pr);
    const rated = history.filter(v => v.sitzt != null);
    const possible = [];
    const missingCount = new Map();
    let longest = 0, tooShort = 0;
    for (const d of days) {
      const r = windowFor(needed, d, project.verfuegbar || {}, personByShort);
      if (!r.ok) {
        for (const b of r.missing) missingCount.set(b, (missingCount.get(b) || 0) + 1);
        continue;
      }
      const span = r.to - r.from;
      if (span > longest) longest = span;
      if (span < needs) { tooShort++; continue; }
      /* The time goes where the most people overlap: the window of the
         needed ones, narrowed to those of the optional people who can
         as long as the rehearsal still fits. */
      let from = r.from, to = r.to;
      const also = [];
      for (const o of optional) {
        const w = windowOfPerson(personByShort.get(o.b), project.verfuegbar || {}, d);
        if (!w) continue;
        const f = Math.max(from, w.from), t2 = Math.min(to, w.to);
        if (t2 - f >= needs) { from = f; to = t2; also.push(o.b); }
      }
      possible.push({ date: d, from: r.from, to: r.to, pref: { from, to }, also });
    }
    return {
      id: pr.id, group: pr.gruppe, needed, minutes: playing, needs,
      scenes: pr.szenen || [],
      optional, history, held: history.length,
      lastRating: rated.length ? rated[rated.length - 1].sitzt : null,
      withoutEntry,
      possible,
      scarcity: possible.length,
      tooShort, longestWindow: longest,
      oftenUnavailable: [...missingCount.entries()]
        .sort((a, b) => b[1] - a[1]).slice(0, 3),
    };
  });

  /* Handing out: scarcest rehearsal first, an evening only once, and one
     person not twice on the same evening.                              */
  // isoDate -> [{ group, from, to }]  in minutes since midnight
  const booked = new Map();
  const book = (iso, group, from, to) => {
    const list = booked.get(iso) || [];
    list.push({ group, from, to });
    booked.set(iso, list);
  };

  /* Fixed dates are settled. They are not recomputed, but they do book
     their people - so the rest gives way to them. */
  const fixed = new Map();
  const today = isoDate(new Date());
  for (const t of project.termine || []) {
    if (!t.bestaetigt || !t.iso || t.iso < today) continue;   // the past is history
    fixed.set(t.probe_id, t);
    // a free rehearsal books each person for their own time only
    if (t.frei) {
      for (const [b, z] of Object.entries(t.zeiten || {}))
        if (asMinutes(z.von) != null && asMinutes(z.bis) != null) book(t.iso, needing([b]), asMinutes(z.von), asMinutes(z.bis));
      continue;
    }
    const pr = rehearsals.find(x => x.id === t.probe_id);
    const group = pr ? pr.needed : needing(t.gruppe || []);
    const from = asMinutes(t.von) ?? 19 * 60;
    const to = asMinutes(t.bis) ?? (from + (pr ? pr.needs : 90));
    book(t.iso, group, from, to);
  }
  for (const pr of rehearsals) {
    const t = fixed.get(pr.id);
    if (!t) continue;
    const d = asDate(t.iso);
    pr.fixed = true;
    pr.proposal = { date: d, iso: t.iso, weekday: d ? d.getDay() : null,
                    from: t.von || '', to: t.bis || '' };
  }

  /* What has never been rehearsed comes before a repeat; among the
     repeats what sits worst comes first. */
  const order = [...rehearsals].filter(x => !x.fixed).sort((a, b) =>
    ((a.held ? 1 : 0) - (b.held ? 1 : 0)) ||
    ((a.lastRating ?? -1) - (b.lastRating ?? -1)) ||
    (a.scarcity - b.scarcity) || (b.minutes - a.minutes));
  for (const pr of order) {
    for (const m of pr.possible) {
      const iso = isoDate(m.date);
      const taken = booked.get(iso) || [];
      // first where the optional people can as well, else anywhere that evening
      let gap = m.also.length ? findGap(pr.needed, m.pref, pr.needs, taken, stages) : null;
      const withOptional = !!gap;
      if (!gap) gap = findGap(pr.needed, m, pr.needs, taken, stages);
      if (!gap) continue;
      pr.proposal = {
        date: m.date, iso, weekday: m.date.getDay(),
        from: clock(gap.from), to: clock(gap.to),
        optional: withOptional ? m.also : [],
      };
      book(iso, pr.needed, gap.from, gap.to);
      break;
    }
    pr.alternatives = pr.possible
      .filter(m => !pr.proposal || isoDate(m.date) !== pr.proposal.iso)
      .slice(0, 4)
      .map(m => ({ date: m.date, weekday: m.date.getDay(),
                   from: clock(m.pref.from), to: clock(m.pref.from + pr.needs) }));
  }

  rehearsals.sort((a, b) => {
    if (a.proposal && b.proposal) return a.proposal.iso.localeCompare(b.proposal.iso);
    if (a.proposal) return -1;
    if (b.proposal) return 1;
    return a.group.length - b.group.length;
  });

  const open = rehearsals.filter(p => !p.proposal).length;
  return {
    rehearsals, until, directors,
    hint: open ? { key: 'msg.without_date',
                   values: { open, total: rehearsals.length } } : null,
  };
}

/* ---------------------------------------------------------------------
   How does one day stand?

   For a company member's calendar: on which day is it worth offering
   time? The measure is one's own rehearsals - if only one's own consent
   is missing for one of them, that is a good day, even when nobody else
   can.

   Levels:
     0  nobody from my rehearsals can
     1  at least one
     2  at least half of one rehearsal
     3  everyone else of one rehearsal - only I am missing
   --------------------------------------------------------------------- */
/* Who is the director? Marked on the company page; there may be none,
   and there may be two. The assistant director is not needed at every
   rehearsal and so does not count here. */
export function directorsOf(project) {
  return (project?.personen || []).filter(x => x.regie).map(x => x.b);
}

export function dayStates(project, person, days) {
  const personByShort = new Map();
  for (const x of project.personen || []) personByShort.set(x.b, x);

  const directors = directorsOf(project);
  const isDirector = directors.includes(person.b);
  // The director's own calendar: every rehearsal is theirs.
  const mine = (project.plan?.proben || []).filter(pr =>
    isDirector || pr.gruppe.includes(person.b));
  const fixed = new Map();
  for (const t of project.termine || [])
    if (t.bestaetigt && t.iso) fixed.set(t.probe_id, t);

  const canOn = (b, date) => !!windowOfPerson(personByShort.get(b), project.verfuegbar, date);

  const blocked = blockedOf(project);
  const states = {};
  for (const t of days) {
    const d = asDate(t.iso);
    if (!d) continue;
    if (blocked.has(t.iso)) { states[t.iso] = { level: 0, best: null, canCome: [], fixed: [], blocked: true }; continue; }

    // Who can make this day at all? The directors are not counted: they
    // plan by striking days, and are there on every other one.
    const canCome = (project.personen || [])
      .filter(x => !directors.includes(x.b) && windowOfPerson(x, project.verfuegbar, d))
      .map(x => x.b);

    let level = 0, best = null;
    const list = [];
    for (const pr of mine) {
      const others = pr.gruppe.filter(b => b !== person.b && !directors.includes(b));
      const here = others.filter(b => canOn(b, d));
      const share = others.length ? here.length / others.length : 1;
      const st = share >= 1 ? 3 : (share >= 0.5 ? 2 : (here.length ? 1 : 0));
      list.push({ rehearsal: pr.id, here: here.length, total: others.length, st, share,
                  group: others, missing: others.filter(b => !canOn(b, d)) });
    }
    /* Which of my rehearsals does the day suit? The most complete one
       first; among complete ones the larger (harder to gather), among
       incomplete ones the one with the fewest people missing. */
    list.sort((a, b) => (b.share - a.share) ||
      (a.share >= 1 ? b.total - a.total : a.missing.length - b.missing.length));
    const worth = list.filter(x => x.here > 0 || x.total === 0);
    if (worth.length) { best = worth[0]; level = best.st; }
    // When each of them can: minutes from midnight, for the bars in the
    // day panel. The directors are there anyway and get no bar.
    const windows = {};
    for (const b of canCome) {
      const w = windowOfPerson(personByShort.get(b), project.verfuegbar, d);
      if (w) windows[b] = [w.from, w.to];
    }
    /* For the director's own calendar: can this rehearsal actually be
       fixed on this day - does a time exist where the WHOLE cast (not
       just "others", the director too) is free? Only then is there a
       sensible default to offer; asking them to fix on a day nobody
       agreed to would be a promise the app cannot back up. */
    const commonWindow = (rehearsalId) => {
      const pr = mine.find(p => p.id === rehearsalId);
      const needed = [...new Set([...(pr?.gruppe || []), ...directors])];
      const w = windowFor(needed, d, project.verfuegbar || {}, personByShort);
      return w.ok ? { from: clock(w.from), to: clock(w.to) } : null;
    };
    states[t.iso] = {
      level, best, canCome, windows,
      suits: worth.slice(0, 4).map(x => ({ rehearsal: x.rehearsal, here: x.here, total: x.total,
        ...(isDirector ? commonWindow(x.rehearsal) : null) })),
      // Fixed dates of MY rehearsals (the director's: all of them).
      fixed: [...fixed.values()].filter(x => x.iso === t.iso &&
          (isDirector || (x.gruppe || []).includes(person.b) ||
           mine.some(pr => pr.id === x.probe_id)))
        .map(x => ({ rehearsal: x.probe_id, from: x.von, to: x.bis,
                     place: x.ort || '',
                     ...(x.frei ? { free: true, names: freeNames(project, x), detail: freeDetail(project, x) } : {}),
                     ...(isEnsemble(x) ? { ensemble: true } : {}) })),
    };
  }
  return states;
}
