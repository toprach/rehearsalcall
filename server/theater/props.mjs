/* Props followed through the script. The director names a prop, gives
   it an icon and one or more search words; the document view then marks
   every place where a word appears - in the lines and in the stage
   directions alike - and steps from one to the next.

   Stored in project.requisiten as [{ id, icon, name, wort }]; "wort" is
   a comma-separated list. A word matches anywhere in a word of the text,
   ignoring case: "Sardine" finds "Sardinen" and "Ölsardine" too. A
   word with a minus in front is left out wherever it stands:
   "Tasche, -Taschentuch" finds the bag but not the handkerchief. */

import crypto from 'node:crypto';

export const MAX_PROPS = 40;

const wordsOf = (prop) => String(prop?.wort || '').split(',').map(w => w.trim().toLowerCase()).filter(Boolean);
// the search words of a prop, lower case; its name when none are given
export function termsOf(prop) {
  const words = wordsOf(prop).filter(w => !w.startsWith('-'));
  return words.length ? words : [String(prop?.name || '').trim().toLowerCase()].filter(Boolean);
}
// the words left out
export const exceptOf = (prop) => wordsOf(prop).filter(w => w.startsWith('-')).map(w => w.slice(1).trim()).filter(Boolean);

// how many entries of the reading order (speeches and directions) name it
export function placesOf(skript, prop) {
  const terms = termsOf(prop), except = exceptOf(prop);
  if (!terms.length) return 0;
  return (skript?.leseabfolge || []).filter(x => {
    const text = except.reduce((t, w) => t.split(w).join(' '), String(x?.text || '').toLowerCase());
    return terms.some(w => text.includes(w));
  }).length;
}

// a prop from a form, or null when it has no name
export function propFrom(fields, id) {
  const name = String(fields.name || '').trim().slice(0, 60);
  if (!name) return null;
  // the icon is one emoji or a short sign, not a sentence
  const icon = Array.from(String(fields.icon || '').trim()).slice(0, 4).join('');
  const wort = String(fields.wort || '').split(',').map(w => w.trim()).filter(Boolean).slice(0, 8)
    .map(w => w.slice(0, 40)).join(', ');
  return { id: id || crypto.randomBytes(3).toString('hex'), icon, name, wort };
}

// what the document view needs
export const forView = (project) => (project.requisiten || [])
  .map(p => ({ id: p.id, icon: p.icon || '', name: p.name, terms: termsOf(p), except: exceptOf(p) }))
  .filter(p => p.terms.length);
