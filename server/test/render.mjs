/* ---------------------------------------------------------------------
   Every view, rendered in every language with made-up data.

   Some pages cannot be reached in a test without outside help - the
   audiobook page with a working key and a running job needs an
   ElevenLabs account. So the views are called directly here, with
   invented voices and a job in progress, and the result is searched for
   the seams a translation leaves: a missing key, a placeholder nobody
   filled, "undefined" in the text.

     node test/render.mjs
   --------------------------------------------------------------------- */

import { views, ABOUT } from '../theater/views.mjs';
import { LANGUAGES } from '../theater/texts.mjs';
import { uprightMedia } from '../theater/upright.mjs';
import { origin } from '../theater/throttle.mjs';
import { parseShows } from '../theater/shows.mjs';
import { feedFor } from '../theater/ics.mjs';
import { cancelFree, ensembleEntry, ensembleFill, answerEnsemble, ensembleCount, archivePast, oneDatePerDay, dayView } from '../theater/dates.mjs';

const project = {
  id: 'abcd1234', titel: 'Test <Play>',
  personen: [
    { id: 'p1', b: 'OBERON', name: 'O. Berg', token: 'tok1' },
    { id: 'p2', b: 'PUCK', name: '', token: 'tok2' },
    { id: 'p3', b: 'TITANIA', name: 'T. Ania', funktion: 'Souffleuse', token: 'tok3' },
  ],
  drehbuch: { quelle: 'dream.md', titel: ['A Dream', 'Act I'], bloecke: 200,
              sprecher: [{ token: 'OBERON', n: 3 }, { token: 'PUCK', n: 2 }, { token: 'ALL', n: 1 }],
              sprecherstil: 'dot', original: { name: 'dream.md', bytes: 12345 } },
  zuordnung: { OBERON: { art: 'person', name: 'O. Berg' }, PUCK: { art: 'rolle', ziel: 'OBERON' },
               ALL: { art: 'gruppe' } },
  skript_ueberblick: { repliken: 120, personen: 3, rollen: 1 },
  plan: { ersatzanteil: 0.2, max_gruppe: 5, abdeckung: 0.93, bearbeitet: '2026-09-01T10:00:00Z',
          proben: [
            { id: 'P01', gruppe: ['OBERON', 'PUCK'], minuten: 12.4, ersatz_anteil: 0.1,
              szenen: [{ szene: 1 }], notiz: 'quietly' },
            { id: 'P02', gruppe: ['OBERON', 'PUCK', 'TITANIA'], minuten: 30, ersatz_anteil: 0,
              szenen: [{ szene: 2 }, { szene: 3 }], nachlese: true },
          ] },
  verfuegbar: { p1: { tage: { '2026-10-01': { von: '19:00', bis: '22:00' }, '2026-10-02': { nein: true } }, stand: '2026-09-01T10:00:00Z' } },
  termine: [{ probe_id: 'P01', iso: '2026-10-01', von: '19:00', bis: '20:00', bestaetigt: true, ort: 'Stage' },
            { probe_id: 'F-a1b2c3', frei: true, iso: '2099-10-01', von: '14:00', bis: '18:00', bestaetigt: true, ort: 'Barn <x>',
              gruppe: ['OBERON', 'PUCK'], zeiten: { OBERON: { von: '14:00', bis: '17:00' }, PUCK: { von: '15:30', bis: '18:00' } } }],
  einstellungen: { bis: '2026-12-01' },
  hoerbuch: { schluessel: 'sk', stimmen: { p1: 'v1' }, modell: 'eleven_v3' },
  gruppenlink: 'https://x/theater/gruppe/abc', regielink: 'https://x/theater/projekt?s=abc',
  drucklink: 'https://x/theater/druck/abc',
};
project.drehbuch.nr = 2; project.drehbuch.hochgeladen = '2026-09-02T10:00:00Z';
project.drehbuch.aenderungen = { geaendert: 3, neu: 1, gestrichen: 2, gleich: 100 };
project.drehbuch.neue_sprecher = ['FAIRY'];
project.fassungen = [{ nr: 1, quelle: 'dream-v1.md', hochgeladen: '2026-09-01T10:00:00Z',
  markdown: 'x', sprecherstil: 'dot', bloecke: 190, repliken: 118, aenderungen: null }];
project.plan.abgleich = { datum: '2026-09-02T10:00:00Z', unsicher: ['P02'], umgebaut: ['P01'] };
project.plan.proben[1].unsicher = true;
project.plan.proben[0].szenen[0].umgebaut = true;
// an ensemble rehearsal: PUCK said yes, the others have not answered
project.termine.push({ probe_id: 'F-e1e2e3', frei: true, ensemble: true, iso: '2099-10-03', von: '10:00', bis: '13:00',
  bestaetigt: true, ort: 'Hall <y>', inhalt: 'Run <1+2>', gruppe: ['PUCK'], zeiten: { PUCK: { von: '10:00', bis: '13:00' } },
  antworten: { PUCK: 'ja' } });
project.auffuehrungen = { url: 'https://x.example/tickets?a=1&b=<2>', abgerufen: '2099-09-01T10:00:00Z',
  liste: [{ iso: '2099-12-31', von: '19:30', notiz: 'Premiere <b>' }, { iso: '2100-01-09', von: '17:00' }] };
project.regie_info = { text: 'Act 2 <by heart>\nbring costumes', zeit: '2099-09-20T10:00:00Z', von: 'TITANIA' };
const diff = { equal: 100, changed: 1, added: 1, removed: 1, hunks: [{ items: [
  { kind: 'changed', old: { nr: 12, who: 'OBERON', text: 'Ill met by moonlight' },
                     new: { nr: 12, who: 'OBERON', text: 'Ill met by daylight' } },
  { kind: 'removed', old: { nr: 13, who: 'PUCK', text: 'Gone.' } },
  { kind: 'added', new: { nr: 13, who: 'TITANIA', text: 'New line <here>' } },
] }] };
const byCue = new Map([[12, new Set(['P01'])], [13, new Set(['P01', 'P02'])]]);
project.personen[2].regie = true;
project.personen[1].assistenz = true;
project.druck_token = 'abcdefghij12345678';
const person = project.personen[0];
const datesResult = {
  until: new Date('2026-12-01'), directors: ['TITANIA'],
  hint: { key: 'msg.without_date', values: { open: 1, total: 2 } },
  rehearsals: [
    { id: 'P01', group: ['OBERON', 'PUCK'], minutes: 12.4, needs: 60, scenes: [1], possible: [{}],
      fixed: true, proposal: { date: new Date('2026-10-01'), iso: '2026-10-01', weekday: 4, from: '19:00', to: '20:00' },
      alternatives: [] },
    { id: 'P02', group: ['OBERON', 'PUCK', 'TITANIA'], minutes: 30, needs: 105, scenes: [2, 3],
      possible: [], withoutEntry: ['TITANIA'], tooShort: 0, longestWindow: 0, oftenUnavailable: [] },
  ],
};
const days = [];
for (let i = 1; i <= 35; i++) {
  const d = new Date(2026, 9, i);
  days.push({ iso: d.toISOString().slice(0, 10), day: d.getDate(), month: d.getMonth(),
              year: d.getFullYear(), weekday: d.getDay() });
}
days.slice(0, 3).forEach(t => { t.outside = true; });
// the shape of dates.mjs dayView: windows, a date with its rows, the past
const rowsOf = (von) => [{ b: 'OBERON', name: 'O. Berg', von, bis: '20:00' }, { b: 'PUCK', name: 'PUCK', von: '19:30', bis: '21:00' }];
const states = Object.fromEntries(days.map((t, i) => [t.iso, {
  past: i < 2, outside: i < 3, blocked: i === 5, ...(i === 9 || i === 8 ? { show: { von: '19:30', notiz: i === 9 ? 'Premiere <b>' : '' } } : {}),
  windows: i % 2 ? { PUCK: [1140, 1320], TITANIA: [1080, 1260], OBERON: [1200, 1380] } : {},
  date: i === 1 || i === 8 ? { id: i === 8 ? 'F-a1b2c3' : '', past: i === 1, names: 'O.+PUCK', detail: 'O. 19\u201320 \u00b7 PUCK 19:30\u201321',
    von: '19:00', bis: '21:00', ort: 'Barn <x>', inhalt: 'Act <II>', rows: rowsOf('19:00'), withMe: true,
    history: i === 1 ? [{ id: 'P01', sitzt: 60, notiz: 'shaky <a>' }] : [] } : null,
}]));
const passages = {
  rehearsal: project.plan.proben[0],
  sum: { own: 10, foreign: 2, chorus: 1 }, silent: ['TITANIA'],
  scenes: [{ szene: 1, act: 'ACT I', nr_von: 1, nr_bis: 9, minuten: 12.4, ersatz_anteil: 0.1,
             missing: ['TITANIA'], silent: [],
             parts: [
               { kind: 'speech', own: true, role: 'OBERON', who: 'OBERON', text: 'Ill met by moonlight.' },
               { kind: 'speech', own: false, role: 'TITANIA', who: 'TITANIA', text: 'What, jealous Oberon!' },
               { kind: 'speech', chorus: true, text: 'All together' },
               { kind: 'direction', text: 'Exit PUCK.' },
               { kind: 'chapter', text: 'SCENE II' },
               { kind: 'table', rows: [{ backstage: [{ kind: 'direction', text: 'noise' }],
                                         onstage: [{ kind: 'speech', own: true, who: 'PUCK', text: 'Here.' }] }] },
             ] }],
};
const audiobook = {
  voices: [{ id: 'v1', name: 'Alice', description: 'warm' }, { id: 'v2', name: 'Bob' }],
  people: [{ id: 'p1', name: 'OBERON', roles: ['PUCK'] }, { id: 'ERZAEHLER', name: 'Narrator', roles: [], isNarrator: true }],
  jobState: { running: true, done: 3, total: 10, skipped: 1, lastLine: 'OBERON: Ill met', bytes: 2_500_000,
              error: null, file: 'p01.mp3', what: { key: 'msg.hb_rehearsal', values: { id: 'P01' } } },
  rehearsals: project.plan.proben,
  models: [['eleven_v3', 'Eleven v3'], ['eleven_multilingual_v2', 'Multilingual v2']],
  acts: [1, 2, 3, 4, 5],
};

const seams = (html) => {
  const found = [];
  html = html.replace(/<script[^>]*>[\s\S]*?<\/script>/g, '');   // scripts and their data are not text
  for (const m of html.matchAll(/\[[a-z]+\.[a-z0-9_]+\]/g)) found.push(m[0]);
  for (const m of html.replace(/<script>[\s\S]*?<\/script>/g, '').matchAll(/\{[a-z]+\}/g)) found.push(m[0]);
  if (/>\s*undefined\s*</.test(html) || /\bNaN\b/.test(html)) found.push('undefined/NaN');
  return [...new Set(found)];
};

let failures = 0;
for (const { code } of LANGUAGES) {
  const A = views(code, '/theater/x', { theme: code === 'de' ? 'dunkel' : 'hell', demo: code === 'en' ? { until: new Date() } : null,
                                        share: code === 'de' ? 'https://x.example/theater/ich/abc/heft' : '',
                                        app: code === 'de' ? { token: 'abc', title: 'A <Dream>', short: 'A <Dream>' } : null });
  // the same, seen by the director of the project
  const AD = views(code, '/theater/mit', { regieProject: project.id, theme: 'hell' });
  const pages = {
    entryPage: () => A.entryPage({ kind: 'error', key: 'r.code_unknown' }),
    entryDemos: () => A.entryPage(null, [{ key: 'midsummer', title: 'A <Dream>' }]),
    settingsPage: () => A.settingsPage({ language: 'de', theme: 'dunkel', font: 'gross' }, '/theater/mit', null,
      { project, person }),
    offlinePage: () => A.offlinePage(),
    settingsAnon: () => A.settingsPage({ language: '', theme: 'hell', font: 'normal' }, '/theater', null, null),
    aboutPage: () => A.aboutPage(),
    projectPage: () => A.projectPage(project, { kind: 'good', key: 'r.created', values: { p1: 'X' } }),
    uploadPage: () => A.uploadPage(project, { kind: 'error', key: 'r.style_unknown', values: { colon: 3, dot: 4 } }),
    castPage: () => A.castPage(project, null, ['PUCK']),
    passagesPage: () => A.passagesPage(project, passages, null),
    passagesMember: () => A.passagesPage(project, passages, null, { member: person }),
    myDatesAll: () => A.myDatesPage(project, person, datesResult, null, { all: true }),
    memberDirector: () => A.memberPage(project, project.personen[2], null, null),
    audiobookPage: () => A.audiobookPage(project, audiobook, { kind: 'good', key: 'r.key_stored' }),
    audiobookDone: () => A.audiobookPage(project, { ...audiobook,
      jobState: { ...audiobook.jobState, running: false, error: 'boom' } }, null),
    companyPage: () => A.companyPage(project, null, 'https://x'),
    pickNamePage: () => A.pickNamePage(project, 'tok', { kind: 'error', key: 'r.name_gone' }),
    memberPage: () => A.memberPage(project, person, null, project.personen[1]),
    memberVoted: () => A.memberPage(project, project.personen[1], { kind: 'good', key: 'ens.thanks_yes' }, null),
    memberHomeEmpty: () => A.memberPage({ ...project, termine: [], regie_info: null }, person, null, null),
    memberHomeDirecting: () => AD.memberPage(project, project.personen[2], { kind: 'good', key: 'home.info_saved' }, null),
    switchPage: () => A.switchPage(project, person, project.personen[1], '/theater/druck/t/mit/PUCK', '/theater/mit'),
    backBar: () => A.backBar('tok', 'OBERON', true),
    backBarAnyone: () => '<html><body>' + A.backBar('tok', '', false) + '<p>x</p>'.repeat(40) + '</body></html>',
    myDatesPage: () => A.myDatesPage(project, person, datesResult, { kind: 'good', key: 'r.now_fixed', values: { p1: 'P01' } }),
    datesPage: () => A.datesPage(project, datesResult, null),
    datesShare: () => A.datesPage(project, datesResult, { kind: 'good', key: 'r.fixed', values: { p1: 'P01' } },
      { text: A.rehearsalMessage(project, { probe_id: 'P01', iso: '2026-10-01', von: '19:00', bis: '20:00', gruppe: ['OBERON', 'PUCK'], ort: 'Barn <east>' },
                                 'https://x.example/theater/gruppe/tok/plan/P01') }),
    myDatesShare: () => A.myDatesPage(project, person, datesResult, { kind: 'good', key: 'r.now_fixed', values: { p1: 'P01' } },
      { share: { text: A.rehearsalMessage(project, { probe_id: 'P01', iso: '2026-10-01', von: '19:00', bis: '', gruppe: ['OBERON'], ort: '' }, 'https://x.example/l') } }),
    myDatesDirect: () => A.myDatesPage(project, person, datesResult, null, { mayDirect: true }),
    freeShare: () => A.myDatesPage(project, person, datesResult, null, { mayDirect: true, all: true,
      share: { text: A.rehearsalMessage(project, project.termine[1], 'https://x.example/l') } }),
    pickNameTo: () => A.pickNamePage(project, 'tok', null, 'plan/P01'),
    datesEmpty: () => A.datesPage(project, { rehearsals: [], hint: { key: 'msg.no_plan' } }, null),
    myTimesPage: () => A.myTimesPage(project, person, { kind: 'good', key: 'r.times_saved', values: { n: 3 } }, days, states, 'https://x.example/theater/ich/abc/kalender.ics'),
    myTimesDirector: () => A.myTimesPage(project, project.personen[2], null, days, states, '',
      { mayDirect: true, messages: { [days[8].iso]: 'Rehearsal <x>' } }),
    printPage: () => A.printPage(project, null),
    docsPage: () => A.docsPage(project, 'https://x/theater/druck/abc'),
    errorPage: () => A.errorPage('f.failed_t', 'f.failed', { reason: 'because' }),
    versionPage: () => A.versionPage(project, project.drehbuch, project.fassungen[0], diff, byCue),
    versionEmpty: () => A.versionPage(project, project.drehbuch, project.fassungen[0],
      { equal: 5, changed: 0, added: 0, removed: 0, hunks: [] }, new Map()),
    commentsPage: () => A.commentsPage({ ...project, kommentare: [
      { id: 'c1', nr: 12, dokument: 'rolle', auszug: 'Ill met <by> moonlight', text: 'Where do I stand?', wer: 'PUCK',
        datum: '2026-09-01T10:00:00Z', frage: true, antwort: null, erledigt: false },
      { id: 'c2', nr: 13, dokument: 'gesamt', auszug: '', text: 'ok', wer: 'OBERON', datum: '2026-09-02T10:00:00Z',
        frage: true, antwort: { text: 'Left.', wer: 'Regie', datum: '2026-09-03T10:00:00Z' }, erledigt: true },
    ] }, { kind: 'good', key: 'r.answer_saved' }),
    commentsEmpty: () => A.commentsPage(project, null),
    propsPage: () => A.propsPage({ ...project, requisiten: [{ id: 'r1', icon: '\u{1F41F}', name: 'Sardine <x>', wort: 'Sardine, Fisch' }],
      skript: { leseabfolge: [{ text: 'Die Sardinen stehen.' }, { text: '(Er nimmt die SARDINE.)' }, { text: 'Nichts.' }] } },
      { kind: 'good', key: 'prop.r_added', values: { name: 'Sardine' } }),
    propsEmpty: () => A.propsPage(project, null),
    myCommentsPage: () => A.myCommentsPage({ ...project, kommentare: [
      { id: 'c1', nr: 12, dokument: 'probenplan', auszug: 'x', text: 'y', wer: 'OBERON', datum: '2026-09-01T10:00:00Z',
        frage: true, antwort: { text: 'Left.', wer: 'Regie', datum: '2026-09-03T10:00:00Z' }, erledigt: true } ] }, person, null),
    docExtras: () => '<html>' + A.docExtras('tok', 'probenplan', person, [
      { id: 'c1', nr: 12, text: 'a <b>', wer: 'OBERON', name: 'O.', datum: '2026-09-01T10:00:00Z', frage: true, antwort: null, erledigt: false }], true,
      [{ b: 'OBERON', name: 'O. <x>' }], { keys: { OBERON: { 3: 'k1.a' } }, steps: { OBERON: { 'k1.a': 2 } } },
      [{ id: 'r1', icon: '\u{1F41F}', name: 'Sardine </script>', terms: ['sardine'] }]) + '</html>',
    bookPage: () => A.bookPage(project, person, [
      { i: 1, nr: 3, act: 'ACT I', chapter: 'SCENE I', cue: { who: 'PUCK', text: 'How now, spirit!', nr: 2 },
        before: ['Enter OBERON.'], lines: [{ who: 'OBERON', text: 'Ill met by moonlight, <proud> Titania.' },
        { direction: 'He turns.' }, { who: 'OBERON', text: 'Tarry.', cont: true }], after: ['Exit.'], cut: false, role: '',
        ctxBefore: [{ who: 'PUCK', text: 'a <b', cont: false }, { text: 'Enter.', dir: true }], ctxAfter: [{ who: 'X', text: 'y' }],
        chunks: [{ key: 'k1.a', cue: { who: 'PUCK', text: 'How now, spirit!' }, lines: [{ who: 'OBERON', text: 'Ill met' }],
                   before: [], after: [], teil: [1, 2], words: 2 },
                 { key: 'k2.b', cue: { who: 'OBERON', text: 'Ill met', own: true }, lines: [{ who: 'OBERON', text: 'Tarry.' }],
                   before: [], after: ['Exit.'], teil: [2, 2], words: 1 }] },
      { i: 2, nr: null, act: '', chapter: '', cue: null, before: [], lines: [{ who: 'OBERON', text: 'x', cut: true }], after: [], cut: true, role: 'KING',
        ctxBefore: [], ctxAfter: [], chunks: [{ key: 'k3.c', cue: null, lines: [{ who: 'OBERON', text: 'x', cut: true }], before: [], after: [], teil: null, words: 1 }] },
    ], 12, { 'k1.a': { s: 3, f: '2026-09-10', l: [2, 2, 0], a: 'win <her>' } }, '2026-09-14',
       [{ id: 'c1', nr: 3, text: 'a <b>', wer: 'OBERON', name: 'O.', datum: '2026-09-01T10:00:00Z', frage: true, antwort: null, erledigt: false }]),
    bookEmpty: () => A.bookPage(project, person, [], 0, {}, '2026-09-14'),
    bookFiltered: () => A.bookPage(project, person, [], 0, {}, '2026-09-14', [], null, { id: 'P<1>', ranges: [[1, 9]] }),
    bookAdhoc: () => A.bookPage(project, person, [], 0, {}, '2026-09-14', [], null, { mit: [project.personen[1].b] }),
    bookRemind: () => A.bookPage(project, person, [], 0, {}, '2026-09-14', [],
      { key: 'BPUSHKEY', zeit: '19:30', zone: 'Europe/Vienna', abos: [{ endpoint: 'https://push.example/<x>' }] }),
    playPage: () => A.playPage(project, person, [
      { kind: 'chapter', text: 'ACT I', act: true }, { kind: 'chapter', text: 'SCENE I', act: false },
      { kind: 'dir', text: 'Enter OBERON and <PUCK>.' }, { kind: 'speech', nr: 1, who: 'PUCK', text: 'How now?', own: false },
      { kind: 'speech', nr: 2, who: 'OBERON', text: 'Ill met <b>', own: true }, { kind: 'speech', nr: null, who: 'OBERON', text: 'Tarry.', own: true, cont: true },
    ], { 2: ['P01', 'P02'] }, [{ id: 'c1', nr: 2, text: 'x', wer: 'OBERON', name: 'O.', datum: '2026-09-01T10:00:00Z', frage: false, antwort: null, erledigt: false }]),
    adminLoginPage: () => A.adminLoginPage({ kind: 'error', key: 'r.admin_wrong' }),
    adminPage: () => A.adminPage([
      { id: 'abcd1234', titel: 'One <play>', angelegt: '2026-09-01T10:00:00Z', email: 'a@b.c',
        people: 3, rehearsals: 2, withEntry: 1 },
      { id: 'efgh5678', titel: 'Two', angelegt: '', email: '', people: 0, rehearsals: 0, withEntry: 0 },
    ], { kind: 'good', key: 'r.admin_created', values: { p1: 'One' } },
       { id: 'abcd1234', titel: 'One <play>', email: 'a@b.c', code: 'ruhig-probe-ab12' },
       'https://x/theater'),
    adminEmpty: () => A.adminPage([], null, null, 'https://x/theater'),
  };
  for (const [name, render] of Object.entries(pages)) {
    let html, problem = '';
    try { html = render(); } catch (e) { problem = 'throws: ' + e.message; }
    const s = html ? seams(html) : [];
    const ok = !problem && s.length === 0 && html.length > 200;
    console.log((ok ? '  ok    ' : '  FAIL  ') + code + ' ' + name + (problem || s.length ? '  - ' + (problem || s.join(' ')) : ''));
    if (!ok) failures++;
  }
}
// a phone held sideways: the phone rules get a turned twin, wide rules stay away from it
{
  const out = uprightMedia('@media (max-width:700px) { html[data-theme="dark"] .a, .b:not(.c,.d) { x:1 } }\n' +
    '@media (min-width:701px) { .e { y:2 } }\n@media print { .f { z:3 } }');
  const ok = out.includes('html.quer[data-theme="dark"] .a, html.quer .b:not(.c,.d) { x:1 }') &&
    out.includes('html:not(.quer) .e { y:2 }') && out.includes('@media print { .f { z:3 } }') && !/html\.quer \.f/.test(out);
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'upright media queries');
  if (!ok) { failures++; console.log(out); }
}
// the brake counts the address the proxy saw, not one the client made up
{
  const ask = (xff) => origin({ headers: xff == null ? {} : { 'x-forwarded-for': xff }, socket: { remoteAddress: '127.0.0.1' } });
  const ok = ask('198.51.100.7') === '198.51.100.7' && ask('203.0.113.9, 198.51.100.7') === '198.51.100.7' &&
    ask('a, b ,198.51.100.7 ') === '198.51.100.7' && ask(null) === '127.0.0.1';
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'throttle: forged X-Forwarded-For entries are ignored');
  if (!ok) failures++;
}
// the start page: everybody in an ensemble rehearsal, "I cannot", the director's notices and note
{
  const A = views('de', '/theater/mit', {});
  const AD = views('de', '/theater/mit', { regieProject: project.id });
  const count = html => (html.match(/value="abstimmen"/g) || []).length;
  const plain = A.memberPage(project, project.personen[0], null, null);
  const open = A.memberPage(project, project.personen[0], null, null, { offen: 'F-e1e2e3' });
  const out = { ...project, termine: project.termine.map(x => x.ensemble ? { ...x, antworten: { OBERON: 'nein' } } : x),
                absagen: [{ id: 'n1', probe_id: 'F-e1e2e3', iso: '2099-10-03', b: 'OBERON', zeit: '2099-09-01T10:00:00Z' },
                          { id: 'n2', probe_id: 'F-e1e2e3', iso: '2099-10-03', b: 'PUCK', zeit: '2099-09-01T10:00:00Z', gelesen: '2099-09-02T10:00:00Z' }] };
  const sorry = A.memberPage(out, out.personen[0], null, null);
  const dir = AD.memberPage(out, project.personen[2], null, null);
  const assist = AD.memberPage(project, project.personen[0], null, null);
  // a free rehearsal one is set for: "in it" opens "I cannot", and who said it is out
  const freeOpen = A.memberPage(project, project.personen[0], null, null, { offen: 'F-a1b2c3' });
  const freeOut = A.memberPage({ ...project, termine: project.termine.map(x => x.probe_id === 'F-a1b2c3'
    ? { ...x, gruppe: ['PUCK'], zeiten: { PUCK: x.zeiten.PUCK }, abgesagt: { OBERON: x.zeiten.OBERON } } : x) }, project.personen[0], null, null);
  const ok = count(plain) === 0 && plain.includes('offen=F-e1e2e3') && plain.includes('Dabei: alle') && !plain.includes('Antwort fehlt') &&
    plain.includes('Act 2 &lt;by heart&gt;') && !plain.includes('name="text"') && !plain.includes('ohne Sie') && plain.includes('AUFFÜHRUNG 19:30') &&
    count(open) === 1 && open.includes('value="nein"') && open.includes('Ich kann leider nicht.') &&
    count(sorry) === 1 && sorry.includes('value="ja"') && sorry.includes('Schade, Sie werden uns fehlen!') && sorry.includes('kann nicht: O. Berg') &&
    !sorry.includes('value="gelesen"') &&
    dir.includes('name="text"') && count(dir) === 0 && (dir.match(/value="gelesen"/g) || []).length === 1 &&
    dir.includes('kann bei der Probe am') && !dir.includes('offen=') &&
    plain.includes('offen=F-a1b2c3') && count(freeOpen) === 1 && freeOpen.includes('Ich kann leider nicht.') &&
    count(freeOut) === 1 && freeOut.includes('Schade, Sie werden uns fehlen!') && !freeOut.includes('offen=F-a1b2c3') &&
    assist.includes('name="text"') && assist.includes('offen=F-e1e2e3');
  // the whole plan as text for WhatsApp: heading, one line per date with sign, time, title and place
  const wa = decodeURIComponent((plain.match(/href="https:\/\/wa\.me\/\?text=([^"]*)"/) || [])[1] || '');
  // each line starts with the sign of its kind
  const waOk = /^Aktueller Probenplan:\n\n(\u{1F3AD}|\u{1F39F}\uFE0F) \*/u.test(wa) && wa.includes('Ensemble-Probe') && /\* \d\d:\d\d–\d\d:\d\d Uhr · /.test(wa) &&
    wa.includes('AUFFÜHRUNG') && plain.includes('&gt; WhatsApp');
  console.log((waOk ? '  ok    ' : '  FAIL  ') + 'start page: the plan shared to WhatsApp');
  if (!waOk) failures++;
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'start page: everybody in, I cannot, notices for the director');
  if (!ok) failures++;
}
// the play: the own names in a direction - the stage role too, in any spelling
{
  const A = views('de', '/theater/mit/stueck', {});
  const p = { id: 'x', titel: 'T', personen: [{ id: 'p1', b: 'MICKEY', name: 'M' }] };
  const html = A.playPage(p, p.personen[0], [
    { kind: 'dir', text: 'MRS.CLACKETT kommt, Mickey schaut. MRS CLACKETT, Mrs.Clackett, MRS.C. und MICKEY. MICKEYS nicht, TIM nicht.' },
    { kind: 'speech', nr: 1, who: 'Mrs Clackett', said: 'MRS.C.', text: 'x', own: true },
    { kind: 'speech', nr: 2, who: 'MICKEY', said: 'MICKEY', text: 'y', own: true },
    { kind: 'speech', nr: 3, who: 'TIM', said: 'TIM', text: 'z', own: false }], {}, []);
  const marked = (html.match(/<mark class="me">[^<]*<\/mark>/g) || []).map(m => m.replace(/<[^>]+>/g, ''));
  const ok = marked.join('|') === 'MRS.CLACKETT|Mickey|MRS CLACKETT|Mrs.Clackett|MRS.C.|MICKEY';
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'play: the stage role is marked in directions too' + (ok ? '' : ' ' + marked.join('|')));
  if (!ok) failures++;
}
// performances from a tickets page: day, month, time, marks; the year from the presale start and the order
{
  const page = '<script type="application/json">{"start":"2026-11-02"}</script><ol class="termine">' +
    '<li class="premiere"><span class="wann"><b>31</b><small>Dez</small></span><span class="was">Donnerstag, 19:30 Uhr ' +
    '<span class="marke-premiere">Premiere</span> <span class="notiz">Silvester &amp; mehr</span></span>' +
    '<span class="karte"><a href="x">Tickets</a></span></li>' +
    '<li><span class="wann"><b>9</b><small>J\u00e4n</small></span><span class="was">Samstag, 19:30 Uhr</span></li>' +
    '<li><span class="wann"><b>24</b><small>Jan</small></span><span class="was">Sonntag, 17:00 Uhr <span class="marke">Derniere</span></span></li>' +
    '<li>Kein Termin hier</li></ol>';
  const got = parseShows(page);
  const noStart = parseShows(page.replace('"start":"2026-11-02"', ''), new Date(2026, 10, 18));
  const feed = feedFor(project, project.personen[0], 'https://x.example').replace(/\r\n /g, '');
  const ok = JSON.stringify(got) === JSON.stringify([{ iso: '2026-12-31', von: '19:30', notiz: 'Premiere \u00b7 Silvester & mehr' },
      { iso: '2027-01-09', von: '19:30' }, { iso: '2027-01-24', von: '17:00', notiz: 'Derniere' }]) &&
    noStart.map(x => x.iso).join() === '2026-12-31,2027-01-09,2027-01-24' &&
    /SUMMARY:AUFF\u00dcHRUNG \u2013 Premiere <b> \u2013 Test <Play>/.test(feed) && /DTSTART:20991231T193000/.test(feed) &&
    /DTEND:20991231T223000/.test(feed) && /UID:abcd1234-auff-2100-01-09@rehearsalcall/.test(feed);
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'performances: read from a page, in the calendar feed' + (ok ? '' : ' ' + JSON.stringify(got)));
  if (!ok) failures++;
}
// a free rehearsal: who is set for it can say they cannot, and take it back
{
  const e = { probe_id: 'F-f', frei: true, iso: '2099-01-05', von: '14:00', bis: '18:00', bestaetigt: true,
              gruppe: ['A', 'B'], zeiten: { A: { von: '14:00', bis: '17:00' }, B: { von: '15:30', bis: '18:00' } } };
  const steps = [
    cancelFree(e, 'B', 'nein', '2099-01-01') && e.gruppe.join() === 'A' && e.abgesagt.B.von === '15:30' && e.bis === '17:00',
    !cancelFree(e, 'B', 'nein', '2099-01-01'), !cancelFree(e, 'C', 'nein', '2099-01-01'), !cancelFree(e, 'A', 'nein', '2099-01-06'),
    cancelFree(e, 'B', 'ja', '2099-01-01') && e.gruppe.join() === 'A,B' && !e.abgesagt && e.bis === '18:00',
    !cancelFree({ ...e, ensemble: true }, 'A', 'nein', '2099-01-01'),
  ];
  const ok = steps.every(Boolean);
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'free rehearsal: I cannot, and back' + (ok ? '' : ' ' + JSON.stringify(steps)));
  if (!ok) failures++;
}
// an ensemble rehearsal: everybody in, "I cannot" takes one out and back, survives a new time, the day being over, the old answers
{
  const p = { personen: [{ b: 'A' }, { b: 'B' }, { b: 'R', regie: true }], termine: [] };
  const e = ensembleEntry(p, '2099-01-05', '10:00', '12:00', 'Hall', 'F-x');
  const steps = [
    !!e && e.gruppe.join() === 'A,B' && e.zeiten.B.bis === '12:00',
    answerEnsemble(p, e, 'B', 'nein', '2099-01-01') && e.gruppe.join() === 'A' && e.antworten.B === 'nein',
    answerEnsemble(p, e, 'B', 'ja', '2099-01-01') && e.gruppe.join() === 'A,B' && !e.antworten.B,
    answerEnsemble(p, e, 'B', 'nein', '2099-01-01'),
    !answerEnsemble(p, e, 'A', 'vielleicht', '2099-01-01'), !answerEnsemble(p, e, 'A', 'nein', '2099-01-06'),
    ensembleCount(p, e).ja.length === 1 && ensembleCount(p, e).nein.length === 1 && ensembleCount(p, e).offen.length === 0,
  ];
  const moved = ensembleEntry(p, '2099-01-05', '14:00', '17:00', 'Hall', 'F-x', e);
  steps.push(moved.antworten.B === 'nein' && moved.zeiten.A.von === '14:00' && moved.gruppe.join() === 'A');
  steps.push(!ensembleEntry(p, '2099-01-05', '17:00', '14:00', '', 'F-y'));
  // the answers of before 30.11.: a yes or none is in, a no stays out
  const old = ensembleFill(p, { ensemble: true, iso: '2099-01-07', von: '10:00', bis: '11:00', antworten: { A: 'ja', B: 'nein' }, gruppe: ['A'] });
  steps.push(old.gruppe.join() === 'A' && JSON.stringify(old.antworten) === '{"B":"nein"}' &&
             ensembleFill(p, { ensemble: true, von: '1', bis: '2', antworten: { A: 'ja' } }).gruppe.join() === 'A,B');
  p.termine = [moved, { probe_id: 'P1', iso: '2099-01-05', von: '18:00', bis: '19:00', bestaetigt: true, gruppe: ['B'] }];
  oneDatePerDay(p);
  steps.push(p.termine.includes(moved) && moved.antworten.B === 'nein');
  p.termine = [moved];
  archivePast(p, '2099-02-01');
  steps.push(p.verlauf[0].ensemble === true && p.verlauf[0].antworten.B === 'nein');
  const ok = steps.every(Boolean);
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'ensemble rehearsal: everybody in, I cannot, old answers, history' + (ok ? '' : ' ' + JSON.stringify(steps)));
  if (!ok) failures++;
}
// props: counted on the director's page, handed to the document view
{
  const { placesOf, propFrom, termsOf } = await import('../theater/props.mjs');
  const A = views('de', '/theater/requisiten', { directorProject: project.id });
  const html = A.propsPage({ ...project, requisiten: [{ id: 'r1', icon: 'x', name: 'Sardine', wort: '' }],
    skript: { leseabfolge: [{ text: 'Die Sardinen.' }, { text: '(SARDINE ab)' }, { text: 'nichts' }] } }, null);
  const doc = A.docExtras('tok', 'gesamt', null, [], false, [], undefined, [{ id: 'r1', icon: 'x', name: 'Tasche', terms: ['tasche'] }]);
  const made = propFrom({ name: ' Whisky ', icon: '\u{1F943}', wort: 'Whisky, Flasche,, ' });
  const ok = html.includes('2 Stellen') && html.includes('value="aendern"') && html.includes('value="neu"') &&
    doc.includes('"props":[{"id":"r1"') && doc.includes('kmt-props') &&
    made.name === 'Whisky' && made.wort === 'Whisky, Flasche' && termsOf(made).join('|') === 'whisky|flasche' &&
    propFrom({ name: '  ' }) === null &&
    placesOf({ leseabfolge: [{ text: 'Die Tasche.' }, { text: 'Ein Taschentuch.' }, { text: 'Taschentuch und Tasche' }] },
             { name: 'Tasche', wort: 'Tasche, -Taschentuch' }) === 2 && placesOf({ leseabfolge: [{ text: 'a' }] }, { name: '' }) === 0;
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'props: director page, words, document data');
  if (!ok) failures++;
}
// a day the director struck shows nobody's availability - not the others', not my own
{
  const struck = { ...project, termine: [], verlauf: [], einstellungen: { ...(project.einstellungen || {}), gesperrt: ['2026-10-01', '2026-10-02'] },
    verfuegbar: { p1: { tage: { '2026-10-01': { von: '19:00', bis: '22:00' }, '2026-10-02': { nein: true }, '2026-10-03': { von: '18:00', bis: '21:00' } } },
                  p2: { tage: { '2026-10-01': { von: '18:00', bis: '22:00' }, '2026-10-03': { von: '18:00', bis: '22:00' } } } } };
  const days = ['2026-10-01', '2026-10-02', '2026-10-03'].map(iso => { const d = new Date(iso + 'T00:00:00');
    return { iso, day: d.getDate(), month: d.getMonth(), year: d.getFullYear(), weekday: d.getDay() }; });
  const v = dayView(struck, struck.personen[0], days);
  const A = views('de', '/theater/mit/zeiten', {});
  const html = A.myTimesPage(struck, struck.personen[0], null, days, v);
  const cellOf = iso => (html.match(new RegExp('<td class="([^"]*)" data-iso="' + iso + '"[\\s\\S]*?</td>')) || [])[0] || '';
  const c1 = cellOf('2026-10-01'), c3 = cellOf('2026-10-03');
  const ok = Object.keys(v['2026-10-01'].windows).length === 0 && v['2026-10-02'].nein.length === 0 && v['2026-10-01'].blocked &&
    Object.keys(v['2026-10-03'].windows).length === 2 && /class="[^"]*blocked/.test(c1) && !/(^| )(others|me)( |$)/.test((c1.match(/^<td class="([^"]*)"/) || [])[1] || 'others') &&
    !/class="who"/.test(c1) && !c1.includes('19:00–22:00') && /class="[^"]*others/.test(c3) && c3.includes('18:00–21:00');
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'struck day: no availability shown, neither the others\' nor mine');
  if (!ok) failures++;
}
// dates in the house: read from lines, shown in the calendar, the home of whoever is only informed, the feed;
// the one only informed is in no ensemble rehearsal and asked for nothing
{
  const { readList, writeList } = await import('../theater/venue.mjs');
  const today = '2026-12-17';
  const tech = readList('buehne', 'Do 17.12.2026 15:00–20:00 Bühnenbild\n2.1. 09:00-10:00 Hinterbühne\nnonsense', today);
  const other = readList('sonstiges', '18.12. ab 16:00 Gastspiel <Bühne>\n22.12. Konzert', today);
  const house = { ...project, termine: [], verlauf: [], theatertermine: [...tech.list, ...other.list],
    personen: [...project.personen, { id: 'p9', b: 'TECHNIK', name: 'Technik', token: 'tok9', nur_info: true }] };
  const days = ['2026-12-17', '2026-12-18', '2026-12-19'].map(iso => { const d = new Date(iso + 'T00:00:00');
    return { iso, day: d.getDate(), month: d.getMonth(), year: d.getFullYear(), weekday: d.getDay() }; });
  const steps = [tech.list.length === 2 && tech.wrong.join() === 'nonsense' && tech.list[1].iso === '2027-01-02',
    other.list[0].von === '16:00' && !other.list[0].bis && other.list[1].text === 'Konzert'];
  const back = readList('buehne', writeList(house, 'buehne', n => 'Xx'), today);
  steps.push(JSON.stringify(back.list) === JSON.stringify(tech.list));
  const ens = ensembleEntry(house, '2099-01-01', '19:00', '22:00', '', 'E1');
  steps.push(!ens.gruppe.includes('TECHNIK') && ens.gruppe.includes('OBERON') && !ensembleCount(house, ens).ja.some(x => x.b === 'TECHNIK'));
  for (const lang of LANGUAGES) {
    const A = views(lang, '/theater/mit/zeiten', {});
    const v = dayView(house, house.personen[3], days);
    const cal = A.myTimesPage(house, house.personen[3], null, days, v);
    const cell = (cal.match(/<td class="[^"]*" data-iso="2026-12-18"[\s\S]*?<\/td>/) || [])[0] || '';
    steps.push(v['2026-12-17'].venue?.[0]?.von === '15:00' && cell.includes('hausz sonstiges') && cell.includes('data-haus=') &&
      !cell.includes('<Bühne>') && !/venue\.|undefined/.test(cal));
    const H = views(lang, '/theater/mit', {});
    const home = H.memberPage(house, house.personen[3], null, null);
    const actor = H.memberPage(house, house.personen[0], null, null);
    steps.push(home.includes('home-item house buehne') && home.includes('<span class="kind" aria-hidden="true">\u{1F528}</span>') && home.includes('Gastspiel &lt;Bühne&gt;') && !home.includes('mem.call') &&
      !actor.includes('home-item house') && !/venue\.|undefined/.test(home));
    const P = views(lang, '/theater/projekt', { directorProject: house.id });
    const pp = P.projectPage(house, null);
    steps.push(pp.includes('value="theatertermine"') && pp.includes('15:00–20:00') && !/venue\.|undefined/.test(pp));
  }
  const ics = feedFor(house, house.personen[3], 'https://x.example');
  steps.push(ics.includes('DTSTART:20261217T150000') && ics.includes('DTSTART;VALUE=DATE:20261222') &&
    ics.includes('DTEND;VALUE=DATE:20261223') && /SUMMARY:Sonstige Termininfo: ab 16:00 Gastspiel/.test(ics));
  const ok = steps.every(Boolean);
  console.log((ok ? '  ok    ' : '  FAIL  ') + 'dates in the house: lines, calendar, home of the crew login, feed, not in the ensemble' + (ok ? '' : ' ' + JSON.stringify(steps)));
  if (!ok) failures++;
}
console.log('  version ' + (ABOUT.version || '(none)'));
console.log(failures ? `\n${failures} FAILED` : '\nall views render clean');
process.exit(failures ? 1 : 0);
