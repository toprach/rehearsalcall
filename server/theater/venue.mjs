/* ---------------------------------------------------------------------
   Dates in the theatre that are not rehearsals (dates.mjs venueOf), as
   the director writes them: one per line,

       Do 17.12.2026 15:00–20:00 Bühnenbild
       18.12. ab 16:00 Volksbühne Steyr
       2026-12-22 Rudi Giovannini

   A weekday in front is read over; a date without a year is the next
   one from two months back on, so a list written in December takes
   January for the new year. A time is a range, "ab" and a start, or
   nothing. The rest of the line is the text.
   --------------------------------------------------------------------- */

import crypto from 'node:crypto';

const two = n => String(n).padStart(2, '0');
const clock = s => {
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(s || '');
  return m && +m[1] < 24 && +m[2] < 60 ? two(m[1]) + ':' + m[2] : null;
};
const realDay = (y, mo, d) => {
  const x = new Date(Date.UTC(y, mo - 1, d));
  return x.getUTCFullYear() === y && x.getUTCMonth() === mo - 1 && x.getUTCDate() === d
    ? y + '-' + two(mo) + '-' + two(d) : null;
};

/* One line, or null when it holds no date. today: 'YYYY-MM-DD'. */
export function readLine(line, today) {
  let s = String(line || '').trim().replace(/\s+/g, ' ');
  if (!s) return null;
  s = s.replace(/^\p{L}{2,10}\.?,? (?=\d)/u, '');              // "Do " / "Mo., "
  let iso = null, m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})\b ?/.exec(s))) iso = realDay(+m[1], +m[2], +m[3]);
  else if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4}|\d{2})?(?=\s|$) ?/.exec(s))) {
    if (m[3]) iso = realDay(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
    else {
      const back = new Date(today + 'T00:00:00Z'); back.setUTCMonth(back.getUTCMonth() - 2);
      const from = back.toISOString().slice(0, 10);
      for (let y = +today.slice(0, 4) - 1; y <= +today.slice(0, 4) + 1 && !iso; y++) {
        const d = realDay(y, +m[2], +m[1]);
        if (d && d >= from) iso = d;
      }
    }
  }
  if (!m || !iso) return null;
  s = s.slice(m[0].length).trim();
  let von = '', bis = '';
  if ((m = /^(\d{1,2}[:.]\d{2}) ?(?:-|–|—|bis) ?(\d{1,2}[:.]\d{2})(?: ?Uhr)?\b ?/i.exec(s)) && clock(m[1]) && clock(m[2])) {
    von = clock(m[1]); bis = clock(m[2]); s = s.slice(m[0].length);
  } else if ((m = /^(?:ab|from) (\d{1,2}[:.]\d{2})(?: ?Uhr)?\b ?/i.exec(s)) && clock(m[1])) {
    von = clock(m[1]); s = s.slice(m[0].length);
  }
  if (von && bis && bis <= von) bis = '';
  const text = s.replace(/^[–—:,-]\s*/, '').trim().slice(0, 160);
  return { iso, ...(von ? { von } : {}), ...(bis ? { bis } : {}), text };
}

/* All lines of one kind: what was read, and the lines that were not. */
export function readList(art, body, today) {
  const list = [], wrong = [];
  for (const line of String(body || '').split(/\r?\n/).slice(0, 300)) {
    if (!line.trim()) continue;
    const x = readLine(line, today);
    if (!x) { wrong.push(line.trim().slice(0, 80)); continue; }
    // the same date keeps its id across saves, so a calendar keeps the event
    const id = crypto.createHash('sha1').update([art, x.iso, x.von || '', x.text].join('|')).digest('hex').slice(0, 12);
    list.push({ id, art, ...x });
  }
  list.sort((a, b) => (a.iso + (a.von || '')).localeCompare(b.iso + (b.von || '')));
  return { list, wrong };
}

/* The stored dates of one kind back as lines, for the form. weekday(d)
   gives the short day name in the page's language, fromWord the "ab"
   (de) or "from" (en) the reader understands. */
export function writeList(project, art, weekday, fromWord = 'ab') {
  return (project.theatertermine || []).filter(x => x?.art === art && x.iso)
    .sort((a, b) => (a.iso + (a.von || '')).localeCompare(b.iso + (b.von || '')))
    .map(x => {
      const [y, mo, d] = x.iso.split('-');
      const day = weekday(new Date(Date.UTC(+y, +mo - 1, +d)).getUTCDay());
      const time = x.von && x.bis ? x.von + '–' + x.bis : x.von ? fromWord + ' ' + x.von : '';
      return [day, `${d}.${mo}.${y}`, time, x.text].filter(Boolean).join(' ');
    }).join('\n');
}
