/* ---------------------------------------------------------------------
   A calendar feed for one person: the rehearsals and the own evenings,
   as iCalendar text that a phone or a desktop calendar subscribes to.

   Times are written "floating" - 19:00 is 19:00 wherever the phone is
   set - which is exactly what a wall-clock rehearsal time means; so no
   time zone block is needed. Fixed rehearsals are events, proposals
   are tentative events, the own evenings are transparent (they do not
   block the calendar). Every event links into the app.

   Generating iCalendar is a page of text; a library would bring
   node_modules to a server that runs without any. So this stays small
   and does the two things that matter: escaping and line folding.
   --------------------------------------------------------------------- */

import { freeNames, freeDetail, ensembleCount } from './dates.mjs';
import { language, isLanguage } from './texts.mjs';

const esc = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const stamp = (iso, hm) => iso.replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
const utcNow = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');

/* Lines longer than 75 octets are folded with CRLF + space. */
function fold(line) {
  const out = [];
  let buf = '';
  for (const ch of line) {
    const bytes = Buffer.byteLength(ch, 'utf8');
    if (Buffer.byteLength(buf, 'utf8') + bytes > (out.length ? 74 : 75)) { out.push(buf); buf = ' '; }
    buf += ch;
  }
  out.push(buf);
  return out.join('\r\n');
}

function event(fields) {
  const lines = ['BEGIN:VEVENT'];
  for (const [k, v] of Object.entries(fields)) if (v != null && v !== '') lines.push(fold(k + ':' + v));
  lines.push('END:VEVENT');
  return lines;
}

export function feedFor(project, person, base) {
  const code = project.einstellungen?.sprache;
  const t = language(isLanguage(code) ? code : 'de').t;
  const me = person.b;
  // the own name, never "me": a calendar shown around has to say whose it is
  const myName = person.name || person.b;
  const link = (id) => base + '/theater/ich/' + (person.token || '') + '/plan/' + encodeURIComponent(id);
  // the day in the calendar, open: one tap from the event to changing it, signed in by the token
  const dayLink = (iso) => base + '/theater/ich/' + (person.token || '') + '/zeiten?tag=' + iso;
  const now = utcNow();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//rehearsalcall//' + esc(project.id) + '//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    fold('X-WR-CALNAME:' + esc(project.titel)), 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
  ];

  const titleFor = (id, group) => {
    const inIt = person.regie || group.includes(me);
    const others = group.filter(b => b !== me);
    if (inIt) return others.length ? t('ics.with_me', { id, me: myName, others: others.join(' + ') }) : t('ics.with_me_alone', { id, me: myName });
    return t('ics.without_me', { id, me: myName, who: group.join(', ') });
  };
  const describe = (id, group, place) => [
    t('ics.cast', { who: group.join(', ') }), place ? t('ics.place', { place }) : '', t('ics.passages', { url: link(id) }),
  ].filter(Boolean).join('\n');

  // an ensemble rehearsal: who comes, who does not, who has not answered - fresh at every fetch
  const answers = (x) => {
    const c = ensembleCount(project, x), names = list => list.map(p => p.name || p.b).join(', ');
    return [['ja', 'ens.yes_list'], ['nein', 'ens.no_list']]
      .map(([k, key]) => t(key, { n: c[k].length }) + (c[k].length ? ': ' + names(c[k]) : '')).join('\n');
  };

  // fixed rehearsals
  for (const x of project.termine || []) {
    if (!x.bestaetigt || !x.iso || !x.von) continue;
    const group = x.gruppe || (project.plan?.proben || []).find(p => p.id === x.probe_id)?.gruppe || [];
    if (x.frei) {
      lines.push(...event({
        UID: project.id + '-' + x.probe_id + '@rehearsalcall',
        DTSTAMP: now,
        DTSTART: stamp(x.iso, x.von),
        DTEND: x.bis ? stamp(x.iso, x.bis) : null,
        SUMMARY: esc(x.ensemble ? t('ens.title') : t('free.title', { who: freeNames(project, x) })),
        DESCRIPTION: esc([x.ensemble ? answers(x) : freeDetail(project, x, '\n'), x.inhalt ? t('free.what_line', { text: x.inhalt }) : '',
          x.ort ? t('ics.place', { place: x.ort }) : '', t('ics.open', { url: dayLink(x.iso) })].filter(Boolean).join('\n')),
        LOCATION: x.ort ? esc(x.ort) : null,
        URL: dayLink(x.iso),
        STATUS: 'CONFIRMED',
      }));
      continue;
    }
    lines.push(...event({
      UID: project.id + '-' + x.probe_id + '@rehearsalcall',
      DTSTAMP: now,
      DTSTART: stamp(x.iso, x.von),
      DTEND: x.bis ? stamp(x.iso, x.bis) : null,
      SUMMARY: esc(titleFor(x.probe_id, group)),
      DESCRIPTION: esc(describe(x.probe_id, group, x.ort) + '\n' + t('ics.open', { url: dayLink(x.iso) })),
      LOCATION: x.ort ? esc(x.ort) : null,
      URL: dayLink(x.iso),
      STATUS: 'CONFIRMED',
    }));
  }

  // the performances, read from the company's page - for everybody. The page
  // gives the start only; three hours stand for the evening.
  for (const x of project.auffuehrungen?.liste || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x?.iso || '') || !/^\d{2}:\d{2}$/.test(x?.von || '')) continue;
    const end = Math.min(Number(x.von.slice(0, 2)) * 60 + Number(x.von.slice(3)) + 180, 23 * 60 + 59);
    lines.push(...event({
      UID: project.id + '-auff-' + x.iso + '@rehearsalcall',
      DTSTAMP: now,
      DTSTART: stamp(x.iso, x.von),
      DTEND: stamp(x.iso, String(Math.floor(end / 60)).padStart(2, '0') + ':' + String(end % 60).padStart(2, '0')),
      SUMMARY: esc(t('show.title') + (x.notiz ? ' \u2013 ' + x.notiz : '') + ' \u2013 ' + project.titel),
      DESCRIPTION: esc(t('ics.show_what', { title: project.titel }) + (project.auffuehrungen.url ? '\n' + project.auffuehrungen.url : '')),
      URL: project.auffuehrungen.url || null,
      STATUS: 'CONFIRMED',
    }));
  }

  // dates in the theatre that are not ours: set building, others on the stage. A
  // time range makes a timed event; without an end it is a day, the start in the title.
  for (const x of project.theatertermine || []) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(x?.iso || '') || !['buehne', 'sonstiges'].includes(x.art)) continue;
    const timed = /^\d{2}:\d{2}$/.test(x.von || '') && /^\d{2}:\d{2}$/.test(x.bis || '') && x.bis > x.von;
    const next = new Date(Date.UTC(+x.iso.slice(0, 4), +x.iso.slice(5, 7) - 1, +x.iso.slice(8, 10) + 1)).toISOString().slice(0, 10);
    const from = !timed && /^\d{2}:\d{2}$/.test(x.von || '') ? t('venue.from', { time: x.von }) + ' ' : '';
    lines.push(...event({
      UID: project.id + '-haus-' + (x.id || x.iso) + '@rehearsalcall',
      DTSTAMP: now,
      ...(timed ? { DTSTART: stamp(x.iso, x.von), DTEND: stamp(x.iso, x.bis) }
        : { 'DTSTART;VALUE=DATE': x.iso.replace(/-/g, ''), 'DTEND;VALUE=DATE': next.replace(/-/g, '') }),
      SUMMARY: esc(t('venue.' + x.art) + ': ' + from + (x.text || '')),
      DESCRIPTION: esc(t('venue.ics_what', { title: project.titel }) + '\n' + t('ics.open', { url: dayLink(x.iso) })),
      URL: dayLink(x.iso),
      // somebody else's date does not fill one's own calendar
      TRANSP: x.art === 'sonstiges' ? 'TRANSPARENT' : null,
    }));
  }

  // the own evenings
  const v = project.verfuegbar?.[person.id] || {};
  for (const [iso, e] of Object.entries(v.tage || {})) {
    if (!e || !e.von || !e.bis) continue;
    lines.push(...event({
      UID: project.id + '-' + person.id + '-frei-' + iso + '@rehearsalcall',
      DTSTAMP: now,
      DTSTART: stamp(iso, e.von),
      DTEND: stamp(iso, e.bis),
      SUMMARY: esc(t('ics.free', { me: myName })),
      DESCRIPTION: esc(t('ics.free_what', { title: project.titel }) + '\n' + t('ics.change', { url: dayLink(iso) })),
      URL: dayLink(iso),
      TRANSP: 'TRANSPARENT',
    }));
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}
