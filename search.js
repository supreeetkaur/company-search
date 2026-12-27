// The search rules. No page code in here, so test.js checks exactly what the page uses.
//
// 1. Tidy what was typed      2. Is it a company number?     3. Pull out a state name
// 4. Every remaining word must match the same name (exact, partial or small typo)
// 5. Rank: exact > partial > typo, then current > old name, then Active, then newest

const EXACT = 0, STARTS = 1, INSIDE = 2, TYPO = 3;

// "Small words" never decide a match, they only break ties.
const SMALL = {
  private: 'private', pvt: 'private', p: 'private',
  limited: 'limited', ltd: 'limited', lmtd: 'limited',
  india: 'india', the: '', and: '', co: '', company: '', ms: '',
};
const SMALL_ENDING = /^(.*?)((?:private|pvt|limited|ltd|india)+)$/;
const STATE_ALIASES = { up: 'Uttar Pradesh', tn: 'Tamil Nadu', wb: 'West Bengal', bengal: 'West Bengal', newdelhi: 'Delhi' };
const LONGEST_QUERY = 100; // the longest name in the list is 45 characters

export const tidy = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^\s*m\/s\.?\s/, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Spellings that sound the same count as the same: ph/f, w/v, y/i, ee/i, oo/u, double letters.
const sound = (s) => s.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/y|ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1');

// How many single-letter mistakes turn a into b (swapping two neighbours counts as one).
// `start` is the same thing against the best-fitting beginning of b, for half-typed words.
export function mistakes(a, b) {
  let before = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev; prev = row;
  }
  return { whole: prev[b.length], start: Math.min(...prev) };
}

function typoDistance(a, b, half, limit) {
  if (a.length - b.length > limit || (!half && b.length - a.length > limit)) return Infinity; // too different in length to bother
  const d = mistakes(a, b);
  return half ? Math.min(d.whole, d.start) : d.whole;
}

const typosAllowed = (word) => (word.length < 4 ? 0 : word.length < 7 ? 1 : 2);

// ponytail: splits on commas, so a quoted "Foo, Bar Ltd" is rejected loudly. Use a CSV library if the list ever has them.
export function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map((l) => l.split(','));
  return lines.map((cells, i) => {
    if (cells.length !== head.length) throw new Error(`Row ${i + 2} of the company list is broken`);
    const r = Object.fromEntries(head.map((h, j) => [h, cells[j]]));
    return {
      number: r.company_number, name: r.name, oldName: r.old_name, state: r.state,
      incorporated: r.incorporated, status: r.status, capital: Number(r.paid_up_capital_inr),
    };
  });
}

function splitName(name) {
  const small = new Set(), words = [];
  for (const w of tidy(name).split(' ')) (w in SMALL ? small.add(SMALL[w]) : words.push(w));
  return { small, words, joined: words.join('') };
}

export function buildIndex(companies) {
  const words = new Set(), joined = new Set(), cores = new Map();
  const rows = companies.map((company) => {
    const fields = [company.name, company.oldName].filter(Boolean).map(splitName);
    for (const f of fields) {
      f.words.forEach((w) => words.add(w));
      joined.add(f.joined);
    }
    for (const key of new Set(fields.map((f) => f.joined))) {
      const f = fields.find((x) => x.joined === key);
      const core = cores.get(key) ?? { label: f.words.map((w) => w[0].toUpperCase() + w.slice(1)).join(' '), brand: f.words[0], joined: key, count: 0 };
      core.count++;
      cores.set(key, core);
    }
    return { company, fields };
  });
  const states = [...new Set(companies.map((c) => c.state))].sort();
  const sameName = new Map();
  for (const c of companies) sameName.set(c.name, (sameName.get(c.name) ?? 0) + 1);
  const sounds = new Map([...words, ...joined].map((w) => [w, sound(w)]));
  return { rows, words, joined, sounds, cores: [...cores.values()], states, sameName };
}

// Which words in the list could this typed word mean? Typos are only tried when nothing fits properly.
function matchWord(typed, index) {
  const hits = new Map();
  for (const w of index.words) {
    if (w === typed) hits.set(w, EXACT);
    else if (w.startsWith(typed)) hits.set(w, STARTS);
    else if (typed.length >= 4 && w.includes(typed)) hits.set(w, INSIDE);
  }
  for (const w of index.joined) {
    if (w === typed) hits.set(w, EXACT);
    else if (w.startsWith(typed)) hits.set(w, STARTS);
  }
  const allowed = typosAllowed(typed);
  if (hits.size || !allowed) return hits;

  let best = allowed;
  const typedSound = sound(typed);
  for (const [w, wSound] of index.sounds) {
    // Half-typed words only count against single words. On joined ones "kaveriyaagro" would fit "kaveriyatrading".
    const half = typed.length >= 5 && index.words.has(w);
    const n = Math.min(typoDistance(typed, w, half, best), typoDistance(typedSound, wSound, half, best));
    if (n > best) continue;
    if (n < best) { hits.clear(); best = n; }
    hits.set(w, TYPO);
  }
  return hits;
}

function findState(joined, index, loose) {
  const key = (s) => tidy(s).replace(/ /g, '');
  const exact = index.states.find((s) => key(s) === joined) ?? STATE_ALIASES[joined];
  if (exact || !loose) return exact;
  return index.states.find((s) => (joined.length >= 4 && key(s).startsWith(joined))
    || (joined.length >= 5 && mistakes(joined, key(s)).whole <= typosAllowed(joined)));
}

// Splits the typed words into: a state, small words, and the words that must match a name.
function readQuery(tokens, index) {
  const rest = [], small = new Set();
  let state;
  for (let i = 0; i < tokens.length; i++) {
    const pair = tokens[i] + (tokens[i + 1] ?? '');
    const pairState = tokens[i + 1] && findState(pair, index, pair.length >= 6);
    if (!state && pairState && !index.joined.has(pair)) { state = pairState; i++; continue; }

    const t = tokens[i];
    if (Object.hasOwn(SMALL, t)) { small.add(SMALL[t]); continue; }
    const isName = matchWord(t, index).size > 0;
    const oneState = findState(t, index, !isName);
    if (!state && oneState) { state = oneState; continue; }

    const glued = !isName && t.match(SMALL_ENDING);
    if (glued && (glued[1] === '' || glued[1].length >= 4)) {
      for (const w of glued[2].match(/private|pvt|limited|ltd|india/g)) small.add(SMALL[w]);
      if (glued[1]) rest.push(glued[1]);
      continue;
    }
    const nearSmall = !isName && t.length >= 4 && ['private', 'limited', 'india'].find((w) => mistakes(t, w).whole <= 1);
    if (nearSmall) small.add(nearSmall);
    else rest.push(t);
  }
  return { rest, small, state };
}

// Can every typed word be found in this one name? Up to 3 typed words may be joined ("blue peak").
function matchField(field, spans, count) {
  const targets = [...field.words, field.joined];
  const best = [{ worst: EXACT, sum: 0 }];
  for (let end = 1; end <= count; end++) {
    for (let n = 1; n <= 3 && n <= end; n++) {
      const from = best[end - n];
      if (!from) continue;
      const level = Math.min(...targets.map((w) => spans[end - n][n - 1].get(w) ?? Infinity));
      if (level === Infinity) continue;
      const next = { worst: Math.max(from.worst, level), sum: from.sum + level };
      if (!best[end] || next.worst < best[end].worst || (next.worst === best[end].worst && next.sum < best[end].sum)) best[end] = next;
    }
  }
  return best[count];
}

const readSpans = (rest, index) => rest.map((_, i) =>
  [1, 2, 3].map((n) => (i + n <= rest.length ? matchWord(rest.slice(i, i + n).join(''), index) : new Map())));

function smallMismatch(typed, has) {
  let n = Number(typed.has('india') !== has.has('india'));
  if (typed.has('private') || typed.has('limited')) n += Number(typed.has('private') !== has.has('private'));
  return n;
}

const byActiveThenNewest = (a, b) =>
  (b.status === 'Active') - (a.status === 'Active')
  || b.incorporated.localeCompare(a.incorporated)
  || a.number.localeCompare(b.number);

function searchNames({ rest, small, state }, numberParts, index) {
  const spans = readSpans(rest, index);
  const found = [];
  for (const { company, fields } of index.rows) {
    if (state && company.state !== state) continue;
    if (!numberParts.every((p) => company.number.includes(p))) continue;
    let best;
    fields.forEach((field, old) => {
      const m = matchField(field, spans, rest.length);
      if (m && (!best || m.worst < best.worst)) best = { ...m, old, extra: smallMismatch(small, field.small) };
    });
    if (best) found.push({ company, matchedOld: best.old === 1, best });
  }
  return found.sort((a, b) => a.best.worst - b.best.worst || a.best.old - b.best.old || a.best.sum - b.best.sum
    || a.best.extra - b.best.extra || byActiveThenNewest(a.company, b.company))
    .map(({ company, matchedOld, best }) => ({ company, matchedOld, guessed: best.worst === TYPO }));
}

// Closest names: only when the main word is recognised, so "Reliance Steels" suggests nothing.
function suggestNames(rest, index) {
  const spans = readSpans(rest, index);
  const typed = rest.join('');
  return index.cores
    .filter((c) => spans.some((bySize) => bySize.some((m) => m.has(c.brand))))
    .map((c) => ({ label: c.label, count: c.count, d: mistakes(typed, c.joined).whole }))
    .sort((a, b) => a.d - b.d || a.label.localeCompare(b.label))
    .slice(0, 6).map(({ label, count }) => ({ label, count }));
}

function closestNumbers(typed, index) {
  const lastSix = /^\d{6}$/.test(typed);
  if (!lastSix && typed.length < 15) return [];
  const limit = lastSix ? 1 : 2; // any two numbers in the list differ in at least 6 places
  return index.rows.map(({ company }) => ({ company, d: mistakes(typed, lastSix ? company.number.slice(-6) : company.number).whole }))
    .filter((x) => x.d <= limit).sort((a, b) => a.d - b.d).slice(0, 3)
    .map(({ company }) => ({ company, matchedOld: false }));
}

// kind: empty | unreadable | long | short | small | found | none | noNumber
export function search(query, index) {
  const answer = (kind, more = {}) => ({ kind, results: [], names: [], closest: [], unknown: [], ...more });
  if (!query.trim()) return answer('empty');
  const text = tidy(query);
  if (!text) return answer('unreadable');
  if (text.length > LONGEST_QUERY) return answer('long');

  let tokens = text.split(' ');
  let numberParts = [];
  if (/\d/.test(text)) {
    if (tokens[0] === 'cin') tokens = tokens.slice(1);
    const typed = tokens.join('').toUpperCase();
    if (typed.length < 3) return answer('short');
    const hits = index.rows.filter(({ company }) => company.number.includes(typed)).map(({ company }) => ({ company, matchedOld: false }));
    if (hits.length) return answer('found', { results: hits.sort((a, b) => byActiveThenNewest(a.company, b.company)) });
    const closest = closestNumbers(typed, index);
    if (closest.length || !tokens.some((t) => /^[a-z]{4,}$/.test(t))) return answer('noNumber', { closest });
    numberParts = tokens.filter((t) => /\d/.test(t)).map((t) => t.toUpperCase());
    tokens = tokens.filter((t) => !/\d/.test(t));
  }

  const read = readQuery(tokens, index);
  if (!read.rest.length && !read.state && !numberParts.length) return answer('small');
  let results = searchNames(read, numberParts, index);

  // Still typing the last word ("manthan logistics priv", "... kera")? Don't flash "no match".
  for (const n of [1, 2]) {
    if (results.length || read.state || tokens.length <= n) break;
    const tail = tokens.slice(-n).join('');
    if (['private', 'limited', 'india', ...index.states.map((s) => tidy(s).replace(/ /g, ''))].some((w) => w.startsWith(tail))) {
      const earlier = readQuery(tokens.slice(0, -n), index);
      if (earlier.rest.length) results = searchNames(earlier, numberParts, index);
    }
  }
  if (results.length) return answer('found', { results, state: read.state });

  const elsewhere = read.state && read.rest.length ? searchNames({ ...read, state: undefined }, numberParts, index).length : 0;
  return answer('none', {
    names: suggestNames(read.rest, index),
    unknown: [...new Set(read.rest)].filter((t) => !matchWord(t, index).size),
    state: read.state, elsewhere, withoutState: read.rest.join(' '),
  });
}

export const applyFilters = (results, states, statuses) => results.filter(({ company }) =>
  (!states.size || states.has(company.state)) && (!statuses.size || statuses.has(company.status)));

export const browseAll = (index) => index.rows.map(({ company }) => ({ company, matchedOld: false }))
  .sort((a, b) => a.company.name.localeCompare(b.company.name) || byActiveThenNewest(a.company, b.company));

// Companies with the exact same name sit together, in the place of the best-ranked one.
export function groupByName(results) {
  const groups = new Map();
  for (const r of results) groups.set(r.company.name, [...(groups.get(r.company.name) ?? []), r]);
  return [...groups.values()];
}
