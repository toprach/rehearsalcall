/* ---------------------------------------------------------------------
   The whole workflow, end to end, against a running instance.

   Every form the application has is submitted once: upload, casting,
   deriving, every change to the plan, entering availability for a whole
   cast, fixing and releasing a date from both sides, the place, the
   company page, switching languages and the About page. A rename that
   breaks one side of a form - as happened once with the upload field -
   shows up here and not in front of a director.

   Every step says what kind of answer it expects. "The page answered"
   is not enough: the casting page answers with an error notice just as
   readily as with a good one, and for a long time this test called
   that ok.

   Usage:
     node test/workflow.mjs http://127.0.0.1:3011 <access-code> <script.md>

   The script that goes with it: beispiel/shakespeare/a-midsummer-nights-dream.md
   - public domain, in the Gutenberg speaker style, five acts.

   Point it at a throwaway project: it changes the plan and the company.
   --------------------------------------------------------------------- */

import fs from 'node:fs';

const [, , BASE = 'http://127.0.0.1:3011', CODE, SCRIPT] = process.argv;
if (!CODE || !SCRIPT) {
  console.error('Usage: node test/workflow.mjs <base-url> <access-code> <script.md>');
  process.exit(2);
}

let cookies = '';
let failures = 0;

function remember(res) {
  const set = res.headers.getSetCookie?.() || [];
  for (const c of set) {
    const [pair] = c.split(';');
    const [name] = pair.split('=');
    cookies = cookies.split('; ').filter(x => x && !x.startsWith(name + '='))
      .concat(pair).join('; ');
  }
}

async function call(method, path, body, headers = {}) {
  const res = await fetch(BASE + path, {
    method, body, redirect: 'manual',
    headers: { cookie: cookies, ...headers },
  });
  remember(res);
  return { status: res.status, text: await res.text(), res };
}

const form = (fields) => ({
  body: new URLSearchParams(fields).toString(),
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
});
const post = (path, fields) => {
  const f = form(fields);
  return call('POST', path, f.body, f.headers);
};

/* The notice on a page: its kind and its text. */
const notice = (html) => {
  const m = /class="notice (good|error)">([\s\S]*?)<\/div>/.exec(html);
  return m ? { kind: m[1], text: m[2].replace(/<[^>]+>/g, '').trim() } : null;
};
const good = (r) => notice(r.text)?.kind === 'good';
const errorNotice = (r) => notice(r.text)?.kind === 'error';
const say = (r) => notice(r.text) ? notice(r.text).kind + ': ' + notice(r.text).text.slice(0, 90)
                                  : 'status ' + r.status;

/* A page must not show the seams: no missing key, no placeholder left
   over, no "undefined" in the text. */
const seams = (html) => {
  const found = [];
  html = html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '');   // scripts and their data are not text
  for (const m of html.matchAll(/\[[a-z]+\.[a-z0-9_]+\]/g)) found.push(m[0]);
  for (const m of html.replace(/<script>[\s\S]*?<\/script>/g, '').matchAll(/\{[a-z]+\}/g))
    found.push(m[0]);
  if (/>\s*undefined\s*</.test(html) || /\bNaN\b/.test(html)) found.push('undefined/NaN');
  return [...new Set(found)];
};

function check(name, ok, detail = '') {
  console.log((ok ? '  ok    ' : '  FAIL  ') + name + (detail ? '  - ' + detail : ''));
  if (!ok) failures++;
}
function clean(name, r) {
  const s = seams(r.text);
  check(name + ' has no seams', s.length === 0, s.join(' '));
}
const esc = s => s.replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---- 1. signing in ---- */
let r = await post('/theater/zugang', { code: CODE });
check('sign in', r.status === 303, 'status ' + r.status);
r = await call('GET', '/theater/projekt');
check('overview', r.status === 200, 'status ' + r.status);
clean('overview', r);

/* ---- 2. uploading the script ---- */
{
  const fd = new FormData();
  fd.append('file', new Blob([fs.readFileSync(SCRIPT)]), SCRIPT.split(/[\\/]/).pop());
  fd.append('style', 'auto');
  r = await call('POST', '/theater/skript', fd);
  check('upload a script', r.status === 303 && !errorNotice(r), say(r));
  r = await call('GET', '/theater/skript');
  check('upload page shows the script', /class="box"/.test(r.text) && r.status === 200);
  clean('upload page', r);
}

/* ---- 3. casting: take over the proposal as it stands ---- */
r = await call('GET', '/theater/besetzung');
clean('casting page', r);
{
  const fields = {};
  for (const m of r.text.matchAll(/<select name="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
    const selected = /<option value="([^"]*)"[^>]*selected/.exec(m[2]);
    fields[m[1]] = selected ? selected[1] : '';
  }
  for (const m of r.text.matchAll(/<input type="text" name="(name_[^"]+)" value="([^"]*)"/g))
    fields[m[1]] = m[2];
  const castSize = Object.keys(fields).filter(k => k.startsWith('art_')).length;
  check('casting page lists speakers', castSize > 0, castSize + ' speakers');
  r = await post('/theater/besetzung', fields);
  check('take over the casting', good(r), say(r));
}

/* ---- 4. the derived rehearsal plan is gone ----

   Rehearsals are the dates with what is rehearsed; old links to the
   plan land on the dates. */
r = await call('GET', '/theater/plan');
check('the old plan page leads to the dates', r.status === 303 &&
      /\/theater\/termine$/.test(r.res.headers.get('location') || ''), 'status ' + r.status);
r = await call('GET', '/theater/projekt');
check('the overview has no plan step', r.status === 200 && !/href="\/theater\/plan"/.test(r.text));

/* The people on the company page - they came out of the casting. */
const people = [...new Set([...(await call('GET', '/theater/leute')).text
  .matchAll(/<span class="chip">([^<]+)<\/span>/g)].map(m => m[1]))];
check('the company came out of the casting', people.length > 0, people.length + ' people');

/* ---- 6b. a new version of the script ----

   A small edit - one speech changed, one added - makes version 2 with
   its changes listed; a cut makes version 3; an older version can be
   made current again. */
{
  const original = fs.readFileSync(SCRIPT, 'utf8');
  const uploadText = async (text, name) => {
    const fd = new FormData();
    fd.append('file', new Blob([text]), name);
    fd.append('style', 'auto');
    return call('POST', '/theater/skript', fd);
  };
  const v2 = original
    .replace('Four days will quickly steep themselves in night;',
             'Four days will quickly steep themselves in darkness;')
    .replace(/\nQUINCE\.\nIs all our company here\?\n/, '\nQUINCE.\nIs all our company here?\nAnd is the weather fair?\n');
  check('version 2 differs from the original', v2 !== original);
  r = await uploadText(v2, 'dream-v2.md');
  check('upload version 2', good(r), say(r));
  clean('upload page after version 2', r);
  check('version 2 is listed with its changes', /\/theater\/skript\/fassung\/2/.test(r.text));
  check('no word of a rehearsal plan', !/\/theater\/plan/.test(r.text));
  r = await call('GET', '/theater/skript/fassung/2');
  check('version 2 compared with version 1', r.status === 200 && /class="diff"/.test(r.text)
        && /class="changed"/.test(r.text), 'status ' + r.status);
  clean('version page', r);
  r = await call('GET', '/theater/skript/fassung/9');
  check('an unknown version gives 404', r.status === 404, 'status ' + r.status);

  const v3 = v2.replace(/\nQUINCE\.\nIs all our company here\?\nAnd is the weather fair\?\n/, '\n');
  check('version 3 differs from version 2', v3 !== v2);
  r = await uploadText(v3, 'dream-v3.md');
  check('upload version 3', good(r) && /\/theater\/skript\/fassung\/3/.test(r.text), say(r));
  r = await post('/theater/skript', { action: 'zurueck', fassung: '2' });
  check('version 2 made current again', good(r), say(r));
  r = await post('/theater/skript', { action: 'zurueck', fassung: '77' });
  check('restoring an unknown version is refused', errorNotice(r), say(r));
}

/* ---- 7. the company page ---- */
const cast = people.slice(0, 3);
{
  // The first person of the target rehearsal becomes the director: from
  // then on the director's calendar counts for every date.
  r = await call('GET', '/theater/leute');
  const idx = r.text.indexOf('<span class="chip">' + esc(cast[0]) + '</span>');
  const id = idx < 0 ? null : (/name="id" value="([^"]+)"/.exec(r.text.slice(idx)) || [])[1];
  check('found ' + cast[0] + ' on the company page', !!id);
  if (id) {
    r = await post('/theater/leute', { action: 'aendern', id, name: 'The Director', regie: '1' });
    check('mark ' + cast[0] + ' as the director', good(r) && /name="regie" value="1" checked/.test(r.text), say(r));
  }
  r = await post('/theater/projekt', { action: 'zeitraum', von: '', bis: '' });
  check('save an empty rehearsal period', good(r), say(r));
  r = await post('/theater/projekt', { action: 'sprache', language: 'de' });
  check('set German as the company language', good(r), say(r));
}
r = await post('/theater/leute', { action: 'neu', b: 'TESTPERSON', name: 'Test Person' });
check('add a person to the company', good(r), say(r));
r = await post('/theater/leute', { action: 'neu', b: 'TESTPERSON', name: 'Twice' });
check('the same short name twice is refused', errorNotice(r), say(r));
r = await post('/theater/leute', { action: 'neu', b: '<b>X</b>', name: 'Injection' });
check('a short name is escaped in the notice', good(r) && !/<b>X<\/b>/.test(r.text) &&
      /&lt;B&gt;X&lt;\/B&gt;/.test(r.text), say(r));
r = await call('GET', '/theater/leute');
clean('company page', r);
for (const short of ['TESTPERSON', '<B>X</B>']) {
  const idx = r.text.indexOf('<span class="chip">' + esc(short) + '</span>');
  const id = idx < 0 ? null : (/name="id" value="([^"]+)"/.exec(r.text.slice(idx)) || [])[1];
  if (id) {
    if (short === 'TESTPERSON') {
      const c = await post('/theater/leute', { action: 'aendern', id, name: 'Renamed Person' });
      check('rename a person', good(c), say(c));
      // only informed: a shared login for the stage crew - its personal link is shown, it is asked for nothing
      const i = await post('/theater/leute', { action: 'aendern', id, name: 'Renamed Person', nur_info: '1' });
      check('a person is set only informed, with a personal link', good(i) &&
        /name="nur_info" value="1" checked/.test(i.text) && /\/theater\/ich\/[A-Za-z0-9_-]{16}/.test(i.text), say(i));
    }
    const d = await post('/theater/leute', { action: 'loeschen', id });
    check('remove ' + short, good(d), say(d));
  } else check('find ' + short, false);
}
r = await post('/theater/leute', { action: 'neuerlink' });
check('new company link', good(r), say(r));

/* ---- 8. the print documents ---- */
r = await call('GET', '/theater/drucken');
clean('print page', r);
const printBase = (/\/theater\/druck\/[a-z0-9]{10,}/.exec(r.text) || [])[0];
check('print page shows its link', !!printBase);
const bookPeople = [...r.text.matchAll(/\/rolle\/([A-Za-z%0-9.]+)"/g)].map(m => m[1]);
if (printBase) {
  const d1 = await call('GET', printBase + '/gesamt');
  check('document /gesamt', d1.status === 200 && d1.text.length > 1000, d1.text.length + ' B');
  check('the document offers its link to send to a computer', /id="barshare"/.test(d1.text));
  const d2 = await call('GET', printBase + '/probenplan');
  check('the old plan document leads to the whole script', d2.status === 303 &&
        /\/gesamt$/.test(d2.res.headers.get('location') || ''), 'status ' + d2.status);
  const d0 = await call('GET', printBase);
  check('document index', d0.status === 200 && /\/gesamt/.test(d0.text));
  clean('document index', d0);
  if (bookPeople[0]) {
    const d = await call('GET', printBase + '/rolle/' + bookPeople[0]);
    check('part book', d.status === 200 && /class="backbar"/.test(d.text), d.text.length + ' B');
    const d3 = await call('GET', printBase + '/rolle/' + bookPeople[0] + '?kontext=3');
    check('part book with more context is longer', d3.status === 200 && d3.text.length > d.text.length,
          d.text.length + ' -> ' + d3.text.length + ' B');
  }
  const file = await call('GET', '/theater/datei/gesamt');
  check('full script as a file', file.status === 200 &&
        /attachment/.test(file.res.headers.get('content-disposition') || ''));
}

/* ---- 9. the member area: a whole cast enters availability ----

   Everyone in one rehearsal says yes to the same evenings. Then the
   dates page has to propose one of them - that is the calendar being
   counted, not merely stored. */
const director = cookies;
check('people to enter times for', cast.length > 1, cast.join(', '));
{
  // From the director's pages straight into somebody's calendar.
  r = await post('/theater/als', { person: 'nobody' });
  check('calendar for an unknown person is refused', errorNotice(r), say(r));
  const page_ = await call('GET', '/theater/leute');
  const idx = page_.text.indexOf('<span class="chip">' + esc(cast[1] || cast[0]) + '</span>');
  const id = (/name="id" value="([^"]+)"/.exec(page_.text.slice(idx)) || [])[1];
  r = await post('/theater/als', { person: id });
  check('calendar for a person from the director pages', r.status === 303 &&
        /\/theater\/mit\/zeiten/.test(r.res.headers.get('location') || ''), 'status ' + r.status);
  r = await call('GET', '/theater/mit/zeiten');
  check('that calendar opens', r.status === 200 && /class="overlay"/.test(r.text));
  check('and the way back to the project is there', /href="\/theater\/projekt"/.test(r.text));
  cookies = director;
}
let days = [];
for (const b of cast) {
  cookies = '';
  const m = await call('GET', printBase + '/mit/' + encodeURIComponent(b) + '?goto=zeiten');
  check('from the part book into the member area (' + b + ')', m.status === 303, 'status ' + m.status);
  if (b === cast[0]) {
    // Through the part book, the director is a member like any other.
    const me0 = await call('GET', '/theater/mit');
    check('no project link through the company link', !/href="\/theater\/projekt"/.test(me0.text));
    const pj0 = await call('GET', '/theater/projekt');
    check('no director rights through the company link', pj0.status === 401, 'status ' + pj0.status);
    // The director strikes days - that needs the rights of the personal link.
    cookies = director;
    const comp = await call('GET', '/theater/leute');
    const ich = (/\/theater\/ich\/([a-z0-9]{10,})/.exec(comp.text) || [])[0];
    cookies = '';
    await call('GET', ich || '/theater/ich/x');
  }
  const cal = await call('GET', '/theater/mit/zeiten');
  check('calendar for ' + b, cal.status === 200 && /class="day /.test(cal.text));
  if (b === cast[0]) {
    clean('calendar', cal);
    days = [...cal.text.matchAll(/name="t_(\d{4}-\d{2}-\d{2})"/g)].map(x => x[1]).slice(0, 12);
  }
  const fields = {};
  for (const iso of days) { fields['t_' + iso] = '1'; fields['v_' + iso] = '18:00'; fields['b_' + iso] = '23:00'; }
  // The director strikes the first of those days for everyone.
  if (b === cast[0]) {
    check('the director can strike days', /name="g_/.test(cal.text));
    fields['g_' + days[0]] = '1';
  }
  const e = await post('/theater/mit/zeiten', fields);
  check('enter availability (' + b + ')', good(e), say(e));
  if (b === cast[0]) check('the struck day shows as struck', new RegExp('class="day [^"]*blocked[^"]*" data-iso="' + days[0] + '"').test(e.text));
  else check('a member sees the struck day but cannot strike', new RegExp('blocked[^"]*" data-iso="' + days[0] + '"').test(e.text) && !/name="g_/.test(e.text));
  if (b === cast[1]) {
    // "I cannot" for a day is a decided no and stays one (a day the director did not strike)
    const nf = {}; days.forEach((d, i) => { nf['t_' + d] = i === 1 ? '' : '1'; nf['v_' + d] = '18:00'; nf['b_' + d] = '23:00'; }); nf['n_' + days[1]] = '1';
    const ne = await post('/theater/mit/zeiten', nf);
    check('a member says they cannot on a day', good(ne) && new RegExp('class="day [^"]*\\bnein\\b[^"]*" data-iso="' + days[1] + '"').test(ne.text) &&
          new RegExp('name="n_' + days[1] + '" value="1"').test(ne.text) && /id="neint"/.test(ne.text) && /class="dot nein"/.test(ne.text), say(ne));
    const back = await post('/theater/mit/zeiten', fields);
    check('and can enter the day again', good(back) && !new RegExp('\\bnein\\b[^"]*" data-iso="' + days[1] + '"').test(back.text), say(back));
  }
  const me = await call('GET', '/theater/mit');
  // Whoever has entered evenings - and the director, who enters none - is not asked for them on the start page.
  check('the start page asks nobody with evenings for their times (' + b + ')', me.status === 200 &&
        !/availability is still missing|Verf\u00fcgbarkeit fehlt noch/.test(me.text) && /Probenplan|Rehearsal plan/.test(me.text));
  clean('member page', me);
  if (b === cast[0]) {
    // Through the personal link (shown on the company page), the rights.
    let pj;
    const saved = cookies; cookies = director;
    const comp = await call('GET', '/theater/leute');
    const ich = (/\/theater\/ich\/([a-z0-9]{10,})/.exec(comp.text) || [])[0];
    check('the company page shows the director\u2019s personal link', !!ich);
    cookies = '';
    pj = await call('GET', ich || '/theater/ich/x');
    check('the personal link signs the director in', pj.status === 303, 'status ' + pj.status);
    pj = await call('GET', '/theater/projekt');
    check('and opens the project', pj.status === 200, 'status ' + pj.status);
    cookies = '';
    pj = await call('GET', ich + '/heft');
    const ics = await call('GET', ich + '/kalender.ics');
    check('the personal link serves a calendar feed', ics.status === 200 && /^BEGIN:VCALENDAR/.test(ics.text) &&
          /text\/calendar/.test(ics.res.headers.get('content-type') || '') && /BEGIN:VEVENT/.test(ics.text) &&
          /\/theater\/ich\/[a-z0-9]+\//.test(ics.text),
          'status ' + ics.status + ' type ' + ics.res.headers.get('content-type') + ' events ' + (ics.text.match(/BEGIN:VEVENT/g) || []).length);
    {
      // every event carries the link to its day, which signs in and opens that day
      const day = (/\/theater\/ich\/[a-z0-9]+\/zeiten\?tag=(\d{4}-\d{2}-\d{2})/.exec(ics.text.replace(/\r\n /g, '')) || [])[1];
      check('a calendar event links to its day', !!day && /(Change|\u00c4ndern): /.test(ics.text.replace(/\r\n /g, '')), ics.text.slice(0, 300));
      const go = await call('GET', ich + '/zeiten?tag=' + day);
      check('and the link opens that day', go.status === 303 && (go.res.headers.get('location') || '').endsWith('/theater/mit/zeiten?tag=' + day),
            'status ' + go.status + ' ' + go.res.headers.get('location'));
    }
    const pl2 = await call('GET', ich + '/plan/P01');
    check('the personal link opens the passages of a rehearsal', pl2.status === 303 &&
          /\/theater\/mit\/plan\//.test(pl2.res.headers.get('location') || ''), 'status ' + pl2.status);
    // the feed fetched through the server, for the browser: own feed as the target
    const px = await post('/theater/mit/kalender-abruf', { url: BASE + ich + '/kalender.ics' });
    check('the server fetches a calendar for the browser', px.status === 200 && /^BEGIN:VCALENDAR/.test(px.text), 'status ' + px.status + ' ' + px.text.slice(0, 40));
    const px2 = await post('/theater/mit/kalender-abruf', { url: 'ftp://example.org/x.ics' });
    check('and refuses anything but http(s)', px2.status === 400, 'status ' + px2.status);
    const tv = await post('/theater/mit/kalender-tresor', { salt: 'AAAA', iv: 'BBBB', data: 'Q0ND' });
    const tg = await call('GET', '/theater/mit/kalender-tresor');
    check('the encrypted calendar vault is kept on the server per person', tv.status === 200 && tg.status === 200 && /"data":"Q0ND"/.test(tg.text),
          'status ' + tv.status + '/' + tg.status);
    const tb = await post('/theater/mit/kalender-tresor', { salt: 'x y', iv: 'BBBB', data: 'Q0ND' });
    const td = await post('/theater/mit/kalender-tresor', { action: 'loeschen' });
    const tg2 = await call('GET', '/theater/mit/kalender-tresor');
    check('a malformed vault is refused and a forgotten one is gone', tb.status === 400 && td.status === 200 && tg2.status === 404,
          'status ' + tb.status + '/' + td.status + '/' + tg2.status);
    const kj = await call('GET', '/theater/kalender.js'), vj = await call('GET', '/theater/vendor/ical.min.js');
    check('the calendar script and its library are served', kj.status === 200 && vj.status === 200 && /ICAL/.test(vj.text));
    check('the personal link with /heft leads to the part book', pj.status === 303 &&
          /\/theater\/mit\/heft$/.test(pj.res.headers.get('location') || ''), 'status ' + pj.status);
    pj = await call('GET', '/theater/mit/heft');
    check('and the part book carries the link to itself', pj.status === 200 &&
          new RegExp('/theater/ich/[a-z0-9]{16}/heft').test(pj.text), 'status ' + pj.status);
    pj = await call('GET', '/theater/mit');
    check('so does the member start page', pj.status === 200 &&
          new RegExp('/theater/ich/[a-z0-9]{16}/heft').test(pj.text), 'status ' + pj.status);
    // Settings for this device: three cookies, applied on the next page.
    pj = await post('/theater/einstellungen', { language: 'en', thema: 'dunkel', schrift: 'gross', back: '/theater/mit' });
    check('settings are saved and lead back', pj.status === 303, 'status ' + pj.status);
    pj = await call('GET', '/theater/mit');
    check('language, look and type size apply', /<html lang="en"/.test(pj.text) && /<html [^>]*data-theme="dark"/.test(pj.text) &&
          /<html [^>]*data-font="gross"/.test(pj.text), 'status ' + pj.status);
    pj = await post('/theater/einstellungen', { language: '', thema: 'hell', schrift: 'normal', back: '/theater/mit' });
    pj = await call('GET', '/theater/mit');
    check('and can be put back', !/<html [^>]*data-theme="dark"/.test(pj.text) && !/<html [^>]*data-font=/.test(pj.text), 'status ' + pj.status);
    cookies = '';
    await call('GET', ich || '/theater/ich/x');
    const me2 = await call('GET', '/theater/mit');
    check('the director sees the project link', /href="\/theater\/projekt"/.test(me2.text));
    cookies = saved;
    check('the company page comes in the project language', /Probenplan/.test(me.text) && /lang="de"/.test(me.text));
    const all = await call('GET', '/theater/mit/termine?alle=1');
    check('all rehearsals for a member', all.status === 200, 'status ' + all.status);
    clean('all rehearsals page', all);
    const pg = await call('GET', '/theater/mit/plan/P01');
    check('an old rehearsal link leads to the dates', pg.status === 303 &&
          /\/theater\/mit\/zeiten$/.test(pg.res.headers.get('location') || ''), 'status ' + pg.status);
    const ah = await call('GET', '/theater/mit/heft?mit=' + encodeURIComponent(cast[0]) + '&mit=' + encodeURIComponent(cast[1]));
    check('an ad-hoc rehearsal narrows the book to the cues of the chosen people', ah.status === 200 &&
          /"mit":\["[A-Z]/.test(ah.text) && /id="adhoc"/.test(ah.text), 'status ' + ah.status);
    const docs = await call('GET', (/\/theater\/druck\/[a-z0-9]{10,}/.exec(me.text) || [])[0] || '/x');
    check('a member reaches the scripts page', docs.status === 200 && /\/gesamt/.test(docs.text));
    const bk = await call('GET', '/theater/mit/heft');
    check('the screen part book lists passages', bk.status === 200 && /class="pass cmt/.test(bk.text) &&
          /id="heft-data"/.test(bk.text) && /class="tabbar"/.test(bk.text), 'status ' + bk.status);
    clean('screen part book', bk);
    const hd = JSON.parse((/<script id="heft-data" type="application\/json">([\s\S]*?)<\/script>/.exec(bk.text) || [])[1] || '{}');
    const firstKey = hd.passages?.[0]?.chunks?.[0]?.key;
    check('the book carries chunks with keys', !!firstKey, JSON.stringify(hd).slice(0, 80));
    let lr = await post('/theater/mit/heft', { key: firstKey || 'x', antwort: 'kann', absicht: 'get <out>' });
    let lj = {}; try { lj = JSON.parse(lr.text); } catch {}
    check('an answer while learning is stored', lr.status === 200 && lj.ok && lj.rec.s === 1 && lj.rec.a === 'get <out>', lr.text.slice(0, 120));
    lr = await post('/theater/mit/heft', { key: firstKey || 'x', antwort: 'nochmal' });
    try { lj = JSON.parse(lr.text); } catch {}
    check('"again" puts it back to step 0, due today', lj.ok && lj.rec.s === 0 && lj.rec.f === hd.today && lj.rec.l.length === 2, lr.text.slice(0, 120));
    lr = await post('/theater/mit/heft', { key: 'nonsense', antwort: 'kann' });
    check('an unknown chunk is refused', lr.status === 400, 'status ' + lr.status);
    const bk2 = await call('GET', '/theater/mit/heft');
    check('the state comes back with the page', new RegExp('"' + firstKey + '":\\{"s":0').test(bk2.text));
    const pl = await call('GET', '/theater/mit/stueck');
    check('the whole play is readable on the screen', pl.status === 200 && /class="say cmt mine"/.test(pl.text) &&
          /id="play-data"/.test(pl.text), 'status ' + pl.status);
    clean('the play page', pl);
    const mf = await call('GET', '/theater/manifest.webmanifest');
    let mj = {}; try { mj = JSON.parse(mf.text); } catch {}
    check('the app manifest is served', mf.status === 200 && mj.start_url === '/theater/mit' && mj.icons?.length >= 2 && mj.orientation === 'portrait', 'status ' + mf.status);
    const sw = await call('GET', '/theater/sw.js');
    check('the service worker is served', sw.status === 200 && /addEventListener\('fetch'/.test(sw.text), 'status ' + sw.status);
    const ic = await fetch(BASE + '/theater/icon-192.png');
    const icb = Buffer.from(await ic.arrayBuffer());
    check('the icon is a PNG', ic.status === 200 && icb.slice(1, 4).toString('ascii') === 'PNG' && icb.length > 500, 'status ' + ic.status);
    check('member pages carry the manifest and the install banner', /rel="manifest"/.test(bk.text) && /id="pwabanner"/.test(bk.text));
    const am = (/href="(\/theater\/app\/[a-z0-9]+\/manifest\.webmanifest)"/.exec(bk.text) || [])[1];
    const af = await call('GET', am || '/theater/app/x/manifest.webmanifest');
    let aj = {}; try { aj = JSON.parse(af.text); } catch {}
    check('the member page names the app of its play', af.status === 200 && typeof aj.name === 'string' && aj.name.length > 0 && aj.id === am.replace('manifest.webmanifest', '') && /^\/theater\/ich\/[a-z0-9]+\/mit$/.test(aj.start_url || ''), af.text.slice(0, 100));
    const ai = await fetch(BASE + (am || '').replace('manifest.webmanifest', 'icon-192.png'));
    check('and its own icon', ai.status === 200 && ai.headers.get('content-type') === 'image/png', 'status ' + ai.status);
    const js = await call('GET', '/theater/heft.js');
    check('the book script is served', js.status === 200 && /heft-data/.test(js.text), 'status ' + js.status);
    check('the book offers the review mode', /data-mode="wiederholen"/.test(bk.text) && /id="heft-wiederholen"/.test(bk.text));

    /* ---- 9a. the daily reminder: a fake push service in this process ---- */
    if (!/id="heft-remind"/.test(bk.text)) {
      const off = await post('/theater/mit/erinnerung', { action: 'zeit', zeit: '19:00' });
      check('no push keys on the server: the reminder route says so (skip)', off.status === 404 && /nokey/.test(off.text), 'status ' + off.status);
    } else {
      const http = await import('node:http');
      const crypto = await import('node:crypto');
      const Push = await import('../theater/push.mjs');
      const received = [];
      const fake = http.createServer((rq, rs) => {
        const parts = []; rq.on('data', c => parts.push(c));
        rq.on('end', () => { received.push({ headers: rq.headers, body: Buffer.concat(parts), url: rq.url }); rs.writeHead(rq.url.endsWith('/gone') ? 410 : 201); rs.end(); });
      });
      await new Promise(res => fake.listen(0, '127.0.0.1', res));
      const ep = 'http://127.0.0.1:' + fake.address().port + '/push/phone1';
      const ua = crypto.createECDH('prime256v1'); ua.generateKeys();
      const p256dh = Push.b64u(ua.getPublicKey()), auth = Push.b64u(crypto.randomBytes(16));
      const jr = (r) => { try { return JSON.parse(r.text); } catch { return {}; } };
      let e = await post('/theater/mit/erinnerung', { action: 'an', endpoint: ep, p256dh, auth, zeit: '19:30', zone: 'Europe/Vienna' });
      check('the phone subscribes with a time', e.status === 200 && jr(e).ok && jr(e).zeit === '19:30' && jr(e).endpoints[0] === ep, e.text.slice(0, 100));
      e = await post('/theater/mit/erinnerung', { action: 'an', endpoint: ep, p256dh: 'abc', auth, zeit: '19:30' });
      check('bad keys are refused', e.status === 400 && /keys/.test(e.text), e.text.slice(0, 80));
      e = await post('/theater/mit/erinnerung', { action: 'zeit', zeit: '25:00' });
      check('a bad time is refused', e.status === 400 && /zeit/.test(e.text), e.text.slice(0, 80));
      e = await post('/theater/mit/erinnerung', { action: 'zeit', zeit: '07:15', zone: 'Mars/Olympus' });
      check('a bad zone is refused', e.status === 400, 'status ' + e.status);
      e = await post('/theater/mit/erinnerung', { action: 'zeit', zeit: '07:15', zone: 'Europe/Vienna' });
      check('the time can be changed', e.status === 200 && jr(e).zeit === '07:15', e.text.slice(0, 80));
      e = await post('/theater/mit/erinnerung', { action: 'probe', endpoint: ep });
      check('a test message is accepted by the push service', e.status === 200 && jr(e).ok && jr(e).status === 201, e.text.slice(0, 100));
      const got = received[received.length - 1];
      check('it arrived with the aes128gcm coding and a vapid token', !!got && got.headers['content-encoding'] === 'aes128gcm'
            && /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]+$/.test(got.headers.authorization || '') && Number(got.headers.ttl) > 0,
            JSON.stringify(got && got.headers).slice(0, 160));
      let plain = {};
      try { plain = JSON.parse(Push.decrypt(got.body, Push.b64u(ua.getPrivateKey()), auth).toString()); } catch (x) { plain = { error: String(x) }; }
      check('and the phone can decrypt it: title, body with the time, the book link',
            typeof plain.title === 'string' && /07:15/.test(plain.body || '') && /^\/theater\/ich\/[a-z0-9]+\/heft$/.test(plain.url || ''), JSON.stringify(plain).slice(0, 160));
      const bk3 = await call('GET', '/theater/mit/heft');
      const hd3 = JSON.parse((/<script id="heft-data" type="application\/json">([\s\S]*?)<\/script>/.exec(bk3.text) || [])[1] || '{}');
      check('the book page carries the subscription and the time', hd3.push && hd3.push.zeit === '07:15' && (hd3.push.endpoints || [])[0] === ep && typeof hd3.push.key === 'string', JSON.stringify(hd3.push));
      clean('the book page with a reminder', bk3);
      // the clock: due from 07:15 Vienna time on, sent once, not twice
      const Rem = await import('../theater/reminders.mjs');
      const entry = { zeit: '07:15', zone: 'Europe/Vienna', abos: [{ endpoint: ep, p256dh, auth }] };
      const at = new Date('2026-09-14T05:15:10Z').getTime();
      check('the clock says due at the chosen minute', Rem.dueNow(entry, at) === '2026-09-14');
      // a dead endpoint is dropped by a test message
      const dead = ep + '/gone';
      e = await post('/theater/mit/erinnerung', { action: 'an', endpoint: dead, p256dh, auth });
      check('a second phone subscribes', e.status === 200 && jr(e).endpoints.length === 2, e.text.slice(0, 100));
      e = await post('/theater/mit/erinnerung', { action: 'probe', endpoint: dead });
      check('a push service answering 410 fails the test message', e.status === 502 && jr(e).status === 410, e.text.slice(0, 100));
      e = await post('/theater/mit/erinnerung', { action: 'probe', endpoint: dead });
      check('and the dead subscription is gone', e.status === 404 && /noabo/.test(e.text), e.text.slice(0, 80));
      e = await post('/theater/mit/erinnerung', { action: 'aus', endpoint: ep });
      check('the phone unsubscribes', e.status === 200 && jr(e).endpoints.length === 0, e.text.slice(0, 80));
      e = await post('/theater/mit/erinnerung', { action: 'probe', endpoint: ep });
      check('no test message without a subscription', e.status === 404, 'status ' + e.status);
      fake.close();
    }
  }
}

/* ---- 9b. comments: a member writes one, the director answers ---- */
{
  // Still signed in as the last cast member (cast[1], through the part book).
  const b = cast[cast.length - 1];
  const bk = await call('GET', printBase + '/rolle/' + encodeURIComponent(b));
  check('the part book carries the comment script', /id="kmt-data"/.test(bk.text));
  const nr = (/data-nr="(\d+)"/.exec(bk.text) || [])[1] || '1';
  let c = await call('POST', printBase + '/kommentar',
    new URLSearchParams({ action: 'neu', doc: 'rolle', nr, auszug: 'a line', text: 'Where do I <stand>?', frage: '1', wer: b }).toString(),
    { 'content-type': 'application/x-www-form-urlencoded' });
  let j = {}; try { j = JSON.parse(c.text); } catch {}
  check('a member writes a question', c.status === 200 && j.ok && j.comment?.wer === b, c.text.slice(0, 80));
  const id = j.comment?.id;
  const bk2 = await call('GET', printBase + '/rolle/' + encodeURIComponent(b));
  check('the comment comes back with the part book', bk2.text.includes('Where do I \\u003cstand>?') || bk2.text.includes('Where do I <stand>?'));
  const own = await call('GET', '/theater/mit/kommentare');
  check('my comments page lists it', own.status === 200 && /Where do I &lt;stand&gt;\?/.test(own.text));
  clean('my comments page', own);
  // Somebody else's part book does not show it.
  cookies = '';
  await call('GET', printBase + '/mit/' + encodeURIComponent(cast[0]) + '?goto=zeiten');
  const other = await call('GET', printBase + '/rolle/' + encodeURIComponent(cast[0]));
  check('another member does not see it', !/Where do I/.test(other.text));
  // The director sees it, answers, marks it done.
  cookies = director;
  let d = await call('GET', '/theater/kommentare');
  check('the director sees the question', d.status === 200 && /Where do I &lt;stand&gt;\?/.test(d.text));
  clean('comments page', d);
  d = await post('/theater/kommentare', { action: 'antwort', id, text: 'Stage left.' });
  check('the director answers', good(d) && /Stage left\./.test(d.text), say(d));
  d = await post('/theater/kommentare', { action: 'erledigt', id });
  check('and marks it answered', good(d), say(d));
  d = await post('/theater/kommentare', { action: 'antwort', id: 'nope', text: 'x' });
  check('an unknown comment is refused', errorNotice(d), say(d));
  // A prop to follow through the script: added, counted, changed, handed to the document.
  d = await post('/theater/requisiten', { action: 'neu', icon: '\u{1F9F1}', name: 'Wall <x>', wort: 'wall' });
  check('the director adds a prop', good(d) && /Wall &lt;x&gt;/.test(d.text) && /\d+ (places|Stellen)/.test(d.text), say(d));
  clean('props page', d);
  const propId = (/name="id" value="([a-f0-9]+)"/.exec(d.text) || [])[1];
  d = await post('/theater/requisiten', { action: 'aendern', id: propId, icon: '\u{1F9F1}', name: 'Wall', wort: 'wall, chink' });
  check('and changes its words', good(d) && /value="wall, chink"/.test(d.text), say(d));
  d = await post('/theater/requisiten', { action: 'neu', name: ' ' });
  check('a prop without a name is refused', errorNotice(d), say(d));
  const withProp = await call('GET', printBase + '/gesamt');
  check('the script view offers the prop', /"props":\[\{"id":"[a-f0-9]+","icon":"[^"]+","name":"Wall","terms":\["wall","chink"\]/.test(withProp.text) &&
        /kmt-props/.test(withProp.text));
  d = await post('/theater/requisiten', { action: 'loeschen', id: propId });
  check('and deletes it', good(d) && !/value="wall, chink"/.test(d.text), say(d));
  // The member sees the answer.
  cookies = '';
  await call('GET', printBase + '/mit/' + encodeURIComponent(b) + '?goto=zeiten');
  const own2 = await call('GET', '/theater/mit/kommentare');
  check('the member sees the answer', /Stage left\./.test(own2.text));
  const bk3 = await call('GET', printBase + '/rolle/' + encodeURIComponent(b));
  check('and the answer travels with the part book', /Stage left\./.test(bk3.text));
  c = await call('POST', printBase + '/kommentar', new URLSearchParams({ action: 'loeschen', id, wer: b }).toString(),
    { 'content-type': 'application/x-www-form-urlencoded' });
  check('the member deletes their comment', /"ok":true/.test(c.text), c.text.slice(0, 60));
  const pl = await call('GET', printBase + '/gesamt');
  check('the whole script carries the comments and the bar', /kmt-data/.test(pl.text) && /id="kmt-goto"/.test(pl.text));
  check('the whole script offers the checking mode with the keys of my lines',
        /id="kmt-check"/.test(pl.text) && new RegExp('"keys":\\{"' + b + '":\\{"\\d+":"').test(pl.text));
  const chk = await call('POST', '/theater/mit/heft', new URLSearchParams({ key: 'x.y', antwort: 'kann', fuer: cast[0] }).toString(),
    { 'content-type': 'application/x-www-form-urlencoded' });
  check('a plain member cannot record for somebody else', chk.status === 403, 'status ' + chk.status);
  // Back to being the last cast member, as the next step expects.
  cookies = '';
  await call('GET', printBase + '/mit/' + encodeURIComponent(b) + '?goto=zeiten');
}

/* ---- 10. dates: proposed, fixed from the company, place, released ---- */
{
  // The director sets the usual place first; it is prefilled when a date is fixed.
  const member = cookies;
  cookies = director;
  let d = await post('/theater/projekt', { action: 'ort', ort: 'Steinbach <hall>' });
  check('the director sets the usual rehearsal place', good(d) && /value="Steinbach &lt;hall&gt;"/.test(d.text), say(d));
  // the performances from a page: a wrong address is refused, a page without dates gives none, empty takes it away
  d = await post('/theater/projekt', { action: 'auffuehrungen', url: 'no address' });
  check('a wrong address for the performances is refused', errorNotice(d), say(d));
  d = await post('/theater/projekt', { action: 'auffuehrungen', url: BASE + '/theater/ueber' });
  check('a page is read for performances', good(d) && new RegExp('value="' + BASE + '/theater/ueber"').test(d.text) && /\b0\b/.test(say(d)), say(d));
  d = await post('/theater/projekt', { action: 'auffuehrungen', url: '' });
  check('and the address can be taken away', good(d) && !/name="url" maxlength="2000" value="http/.test(d.text), say(d));
  // dates in the theatre: one per line, a line without a date is named, the rest kept
  d = await post('/theater/projekt', { action: 'theatertermine', buehne: '17.12.2099 15:00–20:00 Set <building>\nno date',
                                       sonstiges: '18.12.2099 ab 16:00 Guests' });
  check('dates in the theatre are saved, a line without a date is named', errorNotice(d) && /no date/.test(say(d)) &&
    /15:00–20:00 Set &lt;building&gt;/.test(d.text) && /16:00 Guests/.test(d.text), say(d));
  d = await post('/theater/projekt', { action: 'theatertermine', buehne: '', sonstiges: '' });
  check('and taken away again', good(d) && !/Guests/.test(d.text), say(d));
  cookies = member;
  // Still signed in as the last cast member.
  d = await call('GET', '/theater/mit/termine');
  check('my dates page', d.status === 200, 'status ' + d.status);
  clean('my dates page', d);

  cookies = director;
  d = await call('GET', '/theater/termine');
  check('dates page', d.status === 200, 'status ' + d.status);
  clean('dates page', d);
  d = await post('/theater/termine', { action: 'halten', rehearsal: 'P99', iso: '2030-01-01', from: '19:00', to: '21:00' });
  check('fixing an unknown rehearsal is refused', errorNotice(d), say(d));

  /* A free rehearsal from the day panel: no scenes, each person with a
     time of their own inside what they gave for the day. */
  {
    const h = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    cookies = member;
    const refused = await post('/theater/mit/termine', { action: 'frei', iso: '2030-01-01', wer: cast[0], von_x: '19:00' });
    check('a plain member cannot set a free rehearsal', refused.status === 403, 'status ' + refused.status);
    cookies = director;
    const comp = await call('GET', '/theater/leute');
    const ich = (/\/theater\/ich\/([a-z0-9]{10,})/.exec(comp.text) || [])[0];
    cookies = '';
    await call('GET', ich || '/theater/ich/x');
    const cal = await call('GET', '/theater/mit/zeiten');
    const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    let day = null, win = null;
    for (const x of cal.text.matchAll(/data-iso="([^"]+)"[^>]*?data-fenster="([^"]*)"/g)) {
      const w = JSON.parse(x[2].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
      if (Object.keys(w).length) { day = x[1]; win = w; break; }
    }
    check('the day panel knows who has time when', !!day, 'no day with anybody');
    check('and offers to set a rehearsal there', /frei_title/.test(cal.text) && /tafeltabs/.test(cal.text));
    if (day) {
      const who = Object.keys(win).slice(0, 2);
      const form = { action: 'frei', iso: day, wer: who.join(','), place: 'Barn <east>' };
      // the first person for the first hour of their window, the second for all of it
      form['von_' + who[0]] = hm(Math.ceil(win[who[0]][0] / 15) * 15); form['bis_' + who[0]] = hm(Math.ceil(win[who[0]][0] / 15) * 15 + 60);
      if (who[1]) { form['von_' + who[1]] = hm(Math.ceil(win[who[1]][0] / 15) * 15); form['bis_' + who[1]] = hm(Math.min(Math.floor(win[who[1]][1] / 15) * 15, 23 * 60 + 45)); }
      const bad = await post('/theater/mit/termine', { ...form, ['bis_' + who[0]]: form['von_' + who[0]] });
      check('a free rehearsal ending before it starts is refused', bad.status === 400, 'status ' + bad.status);
      const ok = await post('/theater/mit/termine', form);
      let j = {}; try { j = JSON.parse(ok.text); } catch {}
      check('the director sets a free rehearsal', ok.status === 200 && j.ok && j.names && (who.length < 2 || /\+/.test(j.names)) && j.von && j.bis > j.von, ok.text.slice(0, 200));
      const all = await call('GET', '/theater/mit/termine?alle=1');
      clean('my dates page with a free rehearsal', all);
      check('it is in the week calendar, with a dialog', all.text.includes(h(j.names || '-')) && new RegExp('id="chg-' + j.id + '"').test(all.text));
      const tv = await call('GET', '/theater/mit/zeiten');
      check('and on its day in the availability calendar', new RegExp('class="[^"]*\\bfixed\\b[^"]*" data-iso="' + day + '"').test(tv.text));
      check('a day with a date takes no more availability', new RegExp('data-iso="' + day + '" data-edit="0"').test(tv.text) &&
            !new RegExp('name="v_' + day + '"').test(tv.text));
      const msg = await post('/theater/mit/termine', { action: 'nachricht', rehearsal: j.id });
      const share = decodeURIComponent((msg.res.headers.get('location') || '').split('text=')[1] || '');
      check('its message lists who comes when', msg.status === 303 && share.includes(j.names) && /Barn <east>/.test(share) && /\d\u2013\d/.test(share), share.slice(0, 200));
      cookies = director;
      const dp = await call('GET', '/theater/termine');
      clean('dates page with a free rehearsal', dp);
      check('the director\u2019s dates page lists it', new RegExp('name="rehearsal" value="' + j.id + '"').test(dp.text));
      check('with a dialog to change who comes when', new RegExp('value="frei-aendern">\\s*<input type="hidden" name="rehearsal" value="' + j.id + '"').test(dp.text) &&
            new RegExp('name="mit_' + who[0] + '" value="1" checked').test(dp.text));
      {
        // somebody who gave nothing that day can be put in all the same, at
        // any time - settled on the phone
        const dlg = (new RegExp('<dialog id="[^"]*"[^>]*>(?:(?!</dialog>)[\\s\\S])*?value="' + j.id + '"[\\s\\S]*?</dialog>').exec(dp.text) || [''])[0];
        const without = [...dlg.matchAll(/name="mit_([^"]+)" value="1"> [^<]*<span class="small muted">/g)].map(m => m[1]);
        check('people without an entry are offered too, marked so', without.length > 0, without.join(', '));
        // and somebody with an entry can be set outside it, at any time of day
        const own = (new RegExp('<select name="von_' + who[0] + '"[^>]*>([\\s\\S]*?)</select>').exec(dlg) || ['', ''])[1];
        check('the whole day is offered for somebody with an entry', /<option[^>]*>06:00</.test(own) && /<option[^>]*>23:30</.test(own), own.slice(0, 120));
        if (without[0]) {
          const x = without[0];
          const add = await post('/theater/termine', { action: 'frei-aendern', rehearsal: j.id,
            ['mit_' + who[0]]: '1', ['von_' + who[0]]: form['von_' + who[0]], ['bis_' + who[0]]: form['bis_' + who[0]],
            ['mit_' + x]: '1', ['von_' + x]: '07:00', ['bis_' + x]: '08:30' });
          check('and set at a time of the director\u2019s choosing', good(add) && new RegExp('name="mit_' + x + '" value="1" checked').test(add.text), say(add));
        }
      }
      // afterwards: the first person a quarter of an hour later, the second no longer in it
      const later = hm(Math.ceil(win[who[0]][0] / 15) * 15 + 15);
      const changed = await post('/theater/termine', { action: 'frei-aendern', rehearsal: j.id,
        ['mit_' + who[0]]: '1', ['von_' + who[0]]: later, ['bis_' + who[0]]: form['bis_' + who[0]] });
      check('the director changes who comes when', good(changed) && /:15\u2013/.test(changed.text) && /id="sharebox"/.test(changed.text), say(changed));
      if (who[1]) check('and who is no longer in it drops out', !new RegExp('name="mit_' + who[1] + '" value="1" checked').test(changed.text));
      const none = await post('/theater/termine', { action: 'frei-aendern', rehearsal: j.id });
      check('a free rehearsal without anybody is refused', !good(none), say(none));
      const wrong = await post('/theater/termine', { action: 'frei-aendern', rehearsal: j.id,
        ['mit_' + who[0]]: '1', ['von_' + who[0]]: later, ['bis_' + who[0]]: later });
      check('and one ending before it starts', !good(wrong), say(wrong));
      const gone = await post('/theater/termine', { action: 'loesen', rehearsal: j.id });
      check('and cancels it', good(gone) && !new RegExp('value="' + j.id + '"').test(gone.text), say(gone));

      /* An ensemble rehearsal on the same day: everybody is in it; whoever
         cannot says so on the start page, the director sees it there until read. */
      cookies = '';
      await call('GET', ich || '/theater/ich/x');
      const asDirector = cookies;
      const late = await post('/theater/mit/termine', { action: 'frei', ensemble: '1', iso: day, von: '12:00', bis: '10:00' });
      check('an ensemble rehearsal ending before it starts is refused', late.status === 400, 'status ' + late.status);
      const set = await post('/theater/mit/termine', { action: 'frei', ensemble: '1', iso: day, von: '10:00', bis: '12:00',
                                                       place: 'Hall <west>', inhalt: 'Run <1+2>' });
      let e = {}; try { e = JSON.parse(set.text); } catch {}
      check('the director sets an ensemble rehearsal', set.status === 200 && e.ok && /Ensemble/.test(e.names || '') && e.von === '10:00', set.text.slice(0, 200));
      let home = await post('/theater/mit', { action: 'info', text: 'Act 2 <by heart>' });
      check('the director writes the note on the start page', good(home) && home.text.includes('Act 2 &lt;by heart&gt;') && /name="text"/.test(home.text), say(home));
      check('and sees the ensemble rehearsal in the plan, everybody in it', /Ensemble/.test(home.text) && /(In it: everybody|Dabei: alle)/.test(home.text) && !/value="abstimmen"/.test(home.text));
      clean('start page of the director', home);
      cookies = member;
      home = await call('GET', '/theater/mit');
      clean('start page with an ensemble rehearsal', home);
      check('a member reads the note and is in it, without a question', home.text.includes('Act 2 &lt;by heart&gt;') && !/name="text"/.test(home.text) &&
            !/value="abstimmen"/.test(home.text) && new RegExp('offen=' + e.id).test(home.text));
      const tz = await call('GET', '/theater/mit/zeiten');
      check('and in it on the calendar', /"ensemble":true/.test(tz.text) && /"antwort":"","asked":true/.test(tz.text));
      const opened = await call('GET', '/theater/mit?offen=' + e.id);
      check('"in it" offers "I cannot"', new RegExp('name="probe" value="' + e.id + '"><input type="hidden" name="antwort" value="nein"').test(opened.text));
      const odd = await post('/theater/mit', { action: 'abstimmen', probe: e.id, antwort: 'maybe' });
      check('an answer that is neither is refused', errorNotice(odd), say(odd));
      const noInfo = await post('/theater/mit', { action: 'info', text: 'mine now' });
      check('a member cannot write the note', errorNotice(noInfo), say(noInfo));
      const no = await post('/theater/mit', { action: 'abstimmen', probe: e.id, antwort: 'nein' });
      check('the member cannot come and is asked to tell the director', no.status === 200 && /(we will miss you|Sie werden uns fehlen)/.test(no.text) &&
            /value="ja"/.test(no.text), say(no));
      check('and is out of it in the day panel', /"antwort":"nein"/.test((await call('GET', '/theater/mit/zeiten')).text));
      {
        const feed = (await call('GET', ich + '/kalender.ics')).text.replace(/\r\n /g, '');
        check('the calendar event says who cannot come', /(Cannot come|Kann nicht) \(1\): /.test(feed) && /(In it|Dabei) \(\d+\): /.test(feed),
              feed.slice(feed.indexOf('Ensemble'), feed.indexOf('Ensemble') + 300));
      }
      cookies = asDirector;
      home = await call('GET', '/theater/mit');
      const note = (/name="action" value="gelesen"><input type="hidden" name="id" value="([0-9a-f]+)"/.exec(home.text) || [])[1];
      check('the director sees who cannot come, to be read', !!note && /(cannot come to the rehearsal|kann bei der Probe am)/.test(home.text) &&
            /(cannot come|kann nicht): /.test(home.text), (/(cannot come|kann nicht)[^<]*/.exec(home.text) || [''])[0]);
      home = await post('/theater/mit', { action: 'gelesen', id: note || 'x' });
      check('and marks it read', home.status === 200 && !/value="gelesen"/.test(home.text));
      cookies = member;
      const back = await post('/theater/mit', { action: 'abstimmen', probe: e.id, antwort: 'ja' });
      check('the member is in it after all', good(back) && !/(we will miss you|Sie werden uns fehlen)/.test(back.text), say(back));
      cookies = asDirector;
      home = await call('GET', '/theater/mit');
      check('and the director hears of that too', /(in the rehearsal on [^<]* after all|bei der Probe am [^<]* doch dabei)/.test(home.text) && /value="gelesen"/.test(home.text));
      const ask = await post('/theater/mit/termine', { action: 'nachricht', rehearsal: e.id });
      const text = decodeURIComponent((ask.res.headers.get('location') || '').split('text=')[1] || '');
      check('its message says everybody is in it', ask.status === 303 && /Ensemble rehearsal|Ensemble-Probe/.test(text) &&
            /(Everybody is in it|Alle sind dabei)/.test(text) && /\/theater\/mit$/.test(text.trim()), text.slice(0, 300));
      await post('/theater/mit', { action: 'abstimmen', probe: e.id, antwort: 'nein' });
      const moved = await post('/theater/mit/termine', { action: 'frei', ensemble: '1', iso: day, von: '14:00', bis: '16:00', place: 'Hall <west>' });
      let e2 = {}; try { e2 = JSON.parse(moved.text); } catch {}
      home = await call('GET', '/theater/mit');
      check('a new time keeps everybody in it', e2.ok && e2.id === e.id && /(In it: everybody|Dabei: alle)/.test(home.text) && /14:00/.test(home.text), moved.text.slice(0, 200));
      cookies = director;
      const dpe = await call('GET', '/theater/termine');
      clean('dates page with an ensemble rehearsal', dpe);
      check('the dates page offers no person list for it', !new RegExp('value="frei-aendern">\\s*<input type="hidden" name="rehearsal" value="' + e.id + '"').test(dpe.text));
      const pick = await post('/theater/termine', { action: 'frei-aendern', rehearsal: e.id, ['mit_' + who[0]]: '1', ['von_' + who[0]]: '10:00', ['bis_' + who[0]]: '11:00' });
      check('and refuses to pick its people by hand', !good(pick), say(pick));
      const off = await post('/theater/termine', { action: 'loesen', rehearsal: e.id });
      check('the director cancels the ensemble rehearsal', good(off) && !new RegExp('value="' + e.id + '"').test(off.text), say(off));
      cookies = asDirector;
      await post('/theater/mit', { action: 'info', text: '' });
    }
    cookies = director;
  }
}

/* ---- 11. languages and the About page ---- */
r = await post('/theater/projekt', { action: 'sprache', language: '' });
check('company language back to the browser', good(r), say(r));
r = await post('/theater/sprache', { language: 'de', back: '/theater/projekt' });
check('switch language', r.status === 303);
r = await call('GET', '/theater/projekt');
check('page in German after switching', /lang="de"/.test(r.text) && /Besetzung/.test(r.text));
clean('overview in German', r);
r = await call('GET', '/theater/termine');
clean('dates page in German', r);
r = await call('GET', '/theater/ueber');
check('About page in German', r.status === 200 && /Version/.test(r.text) && /\d+\.\d+/.test(r.text));
clean('About page', r);
await post('/theater/sprache', { language: 'en', back: '/theater/projekt' });

/* ---- 12. the audiobook page without a key ---- */
r = await call('GET', '/theater/hoerbuch');
check('audiobook page', r.status === 200, 'status ' + r.status);
clean('audiobook page', r);
r = await post('/theater/hoerbuch', { action: 'schluessel', schluessel: '' });
check('audiobook refuses an empty key', errorNotice(r), say(r));
r = await post('/theater/hoerbuch', { action: 'schluessel', schluessel: 'sk_not_a_real_key' });
check('audiobook refuses a wrong key', errorNotice(r), say(r));

/* ---- 13. signing out ---- */
r = await call('GET', '/theater/abmelden');
check('sign out', r.status === 303);
r = await call('GET', '/theater/projekt');
check('nothing without the cookie', r.status === 401, 'status ' + r.status);

/* ---- 14. administration ----

   Only when the instance has a key and the test knows it: pass it in
   THEATER_ADMIN. A project is made, its code used to sign in, the code
   renewed, the project deleted - and the trail checked at every step. */
const ADMIN = process.env.THEATER_ADMIN || '';
if (!ADMIN) {
  console.log('  --    administration skipped (set THEATER_ADMIN to test it)');
} else {
  cookies = '';
  r = await call('GET', '/theater/admin');
  check('admin asks for the key', r.status === 200 && /name="key"/.test(r.text), 'status ' + r.status);
  clean('admin login page', r);
  r = await post('/theater/admin', { key: 'not-the-key' });
  check('admin refuses a wrong key', r.status === 401 && errorNotice(r), say(r));
  r = await post('/theater/admin', { key: ADMIN });
  check('admin accepts the key', r.status === 303, 'status ' + r.status);
  r = await call('GET', '/theater/admin');
  check('admin lists the projects', r.status === 200 && /name="action" value="neu"/.test(r.text));
  clean('admin page', r);
  r = await post('/theater/admin', { action: 'neu', titel: 'Workflow <test>', email: 'nonsense' });
  check('admin insists on an email address', errorNotice(r), say(r));
  r = await post('/theater/admin', { action: 'neu', titel: 'Workflow <test>', email: 'regie@example.org' });
  check('admin creates a project', good(r) && /Workflow &lt;test&gt;/.test(r.text), say(r));
  clean('admin page after creating', r);
  const code1 = (/id="freshcode">([^<]+)</.exec(r.text) || [])[1];
  const rowStart = r.text.indexOf('<b>Workflow &lt;test&gt;</b>');
  const id = (/<code>([a-z0-9]{8})<\/code>/.exec(r.text.slice(rowStart)) || [])[1];
  check('the code is shown once', !!code1 && /^[a-z0-9]{6}$/.test(code1 || ''), code1);
  check('the new project is in the list', !!id, id);
  check('the email is offered as a mail link', /href="mailto:regie%40example.org\?subject=/.test(r.text));
  const admin = cookies;

  cookies = '';
  r = await post('/theater/zugang', { code: code1 || 'x' });
  check('the new code signs a director in', r.status === 303, 'status ' + r.status);
  r = await call('GET', '/theater/projekt');
  check('the new project opens', r.status === 200 && /Workflow &lt;test&gt;/.test(r.text));

  cookies = admin;
  r = await post('/theater/admin', { action: 'code', id });
  check('admin renews the code', good(r), say(r));
  const code2 = (/id="freshcode">([^<]+)</.exec(r.text) || [])[1];
  check('a different code came out', !!code2 && code2 !== code1, code2);
  cookies = '';
  r = await post('/theater/zugang', { code: code1 || 'x' });
  check('the old code no longer works', r.status === 401, 'status ' + r.status);
  r = await post('/theater/zugang', { code: code2 || 'x' });
  check('the new code works', r.status === 303, 'status ' + r.status);

  cookies = admin;
  r = await post('/theater/admin', { action: 'loeschen', id, bestaetigung: 'wrong' });
  check('deleting needs the title', errorNotice(r), say(r));
  r = await post('/theater/admin', { action: 'loeschen', id, bestaetigung: 'Workflow <test>' });
  check('admin deletes the project', good(r) && !new RegExp('value="' + id + '"').test(r.text), say(r));
  cookies = '';
  r = await post('/theater/zugang', { code: code2 || 'x' });
  check('the deleted project cannot be opened', r.status === 401, 'status ' + r.status);
  cookies = admin;
  r = await call('GET', '/theater/admin/abmelden');
  check('admin signs out', r.status === 303);
  r = await call('GET', '/theater/admin');
  check('admin asks for the key again', /name="key"/.test(r.text));
}

console.log(failures ? `\n${failures} FAILED` : '\nall steps passed');
process.exit(failures ? 1 : 0);
