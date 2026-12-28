// The search rules. No page code in here, so test.js checks exactly what the page uses.
//
// 1. Tidy what was typed      2. Is it a company number?     3. Set aside a state name, cities and small words
// 4. Every remaining word must match the same name (exact, partial or small typo)
// 5. Rank: exact > partial > typo, then current > old name, then Active, then newest
// 6. Nothing found? Try other states, then leave out unknown words (see nearest)

const EXACT = 0, STARTS = 1, INSIDE = 2, TYPO = 3;

// "Small words" never decide a match, they only break ties.
const SMALL = {
  private: 'private', pvt: 'private', p: 'private',
  limited: 'limited', ltd: 'limited', lmtd: 'limited',
  india: 'india', the: '', and: '', co: '', company: '', ms: '',
};
const SMALL_ENDING = /^(.*?)((?:private|pvt|limited|ltd|india)+)$/;
const STATE_ALIASES = { up: 'Uttar Pradesh', tn: 'Tamil Nadu', wb: 'West Bengal', bengal: 'West Bengal', newdelhi: 'Delhi' };
// Big cities people add to a name. The list only has states, so these are set aside and the page says so.
// Not Agra: it is one letter from "agro", a word in many names here. test.js checks no city is in a company name.
export const CITIES = new Set(`mumbai bombay navimumbai thane pune nagpur nashik chennai madras coimbatore madurai kolkata calcutta
  bangalore bengaluru mysore mysuru hyderabad visakhapatnam vizag vijayawada kochi cochin ahmedabad surat vadodara baroda rajkot jaipur
  jodhpur udaipur lucknow kanpur varanasi noida ghaziabad gurgaon gurugram faridabad chandigarh ludhiana amritsar indore bhopal patna
  ranchi raipur bhubaneswar guwahati`.split(/\s+/));
const LONGEST_QUERY = 100; // the longest name in the list is 45 characters

export const tidy = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^\s*m\/s\.?\s/, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Spellings that sound the same count as the same: ph/f, w/v, y/i, ee/i, oo/u, double letters.
const sound = (s) => s.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/y|ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1');

// What is left without vowels, so "chmcls" and "chemicals" are the same.
const consonants = (s) => sound(s).replace(/[aeiou]/g, '').replace(/(.)\1+/g, '$1');
const title = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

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
const COLUMNS = ['company_number', 'name', 'old_name', 'state', 'incorporated', 'status', 'paid_up_capital_inr'];
export function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map((l) => l.split(','));
  const missing = COLUMNS.find((c) => !head.includes(c));
  if (missing) throw new Error(`The column “${missing}” is missing.`);
  return lines.map((cells, i) => {
    if (cells.length !== head.length) throw new Error(`Row ${i + 2} has ${cells.length} values instead of ${head.length}. Check it for an extra or missing comma.`);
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

// The whole name written one way, so "Pvt Ltd" equals "Private Limited". "Limited" and "Private Limited" stay different.
const fullName = (name) => tidy(name).split(' ').map((w) => SMALL[w] ?? w).join(' ');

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
      const core = cores.get(key) ?? { label: title(f.words.join(' ')), brand: f.words[0], joined: key, count: 0 };
      core.count++;
      cores.set(key, core);
    }
    return { company, fields };
  });
  const states = [...new Set(companies.map((c) => c.state))].sort();
  const statuses = [...new Set(companies.map((c) => c.status))].sort();
  const sameName = new Map();
  for (const c of companies) sameName.set(c.name, (sameName.get(c.name) ?? 0) + 1);
  // Companies whose old name is now another company's current name. Only used for the warning, never for searching.
  const names = companies.map((c) => fullName(c.name));
  const oldNameTaken = new Set(companies.filter((c, i) => {
    const old = c.oldName && fullName(c.oldName);
    return old && names.some((name, j) => j !== i && name === old);
  }));
  const sounds = new Map([...words, ...joined].map((w) => [w, sound(w)]));
  const bare = new Map([...words].map((w) => [w, consonants(w)]));
  return { rows, words, joined, sounds, bare, cores: [...cores.values()], states, statuses, sameName, oldNameTaken };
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
  const soundAllowed = typosAllowed(typedSound); // "xxxxx" sounds like just "x", which is too short to guess from
  for (const [w, wSound] of index.sounds) {
    // Half-typed words only count against single words. On joined ones "kaveriyaagro" would fit "kaveriyatrading".
    const half = typed.length >= 5 && index.words.has(w);
    const n = Math.min(typoDistance(typed, w, half, best), soundAllowed ? typoDistance(typedSound, wSound, half, best) : Infinity);
    if (n > best) continue;
    if (n < best) { hits.clear(); best = n; }
    hits.set(w, TYPO);
  }
  const typedConsonants = consonants(typed);
  if (!hits.size && typedConsonants.length >= 4) for (const [w, c] of index.bare) if (c === typedConsonants) hits.set(w, TYPO);
  return hits;
}

// How well a typed word is known: EXACT to TYPO, or Infinity if it is in no name at all.
const levelOf = (typed, index) => Math.min(...matchWord(typed, index).values());
const isProper = (typed, index) => levelOf(typed, index) < TYPO;

function findState(joined, index, loose) {
  const key = (s) => tidy(s).replace(/ /g, '');
  const exact = index.states.find((s) => key(s) === joined) ?? STATE_ALIASES[joined];
  if (exact || !loose) return exact;
  return index.states.find((s) => (joined.length >= 4 && key(s).startsWith(joined))
    || (joined.length >= 5 && mistakes(joined, key(s)).whole <= typosAllowed(joined)));
}

// Splits the typed words into: a state, cities, small words, and the words that must match a name.
function readQuery(tokens, index) {
  const rest = [], cities = [], small = new Set();
  let state;
  for (let i = 0; i < tokens.length; i++) {
    const pair = tokens[i] + (tokens[i + 1] ?? '');
    const pairState = tokens[i + 1] && findState(pair, index, pair.length >= 6);
    if (!state && pairState && !index.joined.has(pair)) { state = pairState; i++; continue; }

    const t = tokens[i];
    if (CITIES.has(t)) { cities.push(title(t)); continue; }
    if (CITIES.has(pair)) { cities.push(title(`${t} ${tokens[i + 1]}`)); i++; continue; } // "navi mumbai"
    if (Object.hasOwn(SMALL, t)) { small.add(SMALL[t]); continue; }
    const isName = matchWord(t, index).size > 0;
    const oneState = findState(t, index, !isName);
    if (!state && oneState) { state = oneState; continue; }
    if (i === tokens.length - 1 && t.length >= 4 && !isProper(t, index) && [...CITIES].some((c) => c.startsWith(t))) { cities.push(title(t)); continue; } // still typing it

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
  return { rest, small, state, cities };
}

// Can every typed word be found in this one name? Up to 3 typed words may be joined ("blue peak").
function matchField(field, spans, count) {
  const targets = [...field.words, field.joined];
  const best = [{ worst: EXACT, sum: 0, used: [] }];
  for (let end = 1; end <= count; end++) {
    for (let n = 1; n <= 3 && n <= end; n++) {
      const from = best[end - n];
      if (!from) continue;
      const levels = targets.map((w) => spans[end - n][n - 1].get(w) ?? Infinity);
      const level = Math.min(...levels);
      if (level === Infinity) continue;
      const next = { worst: Math.max(from.worst, level), sum: from.sum + level, used: [...from.used, targets[levels.indexOf(level)]] };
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
      if (m && (!best || m.worst < best.worst)) best = { ...m, old, extra: smallMismatch(small, field.small), field };
    });
    if (best) found.push({ company, matchedOld: best.old === 1, best });
  }
  return found.sort((a, b) => a.best.worst - b.best.worst || a.best.old - b.best.old || a.best.sum - b.best.sum
    || a.best.extra - b.best.extra || byActiveThenNewest(a.company, b.company))
    .map(({ company, matchedOld, best }) => ({ company, matchedOld, guessed: best.worst === TYPO, label: labelFor(best) }));
}

// The part of a name that was searched for, spelled correctly: "vasundhara" -> "Vasundhra".
const labelFor = ({ field, used }) => title(field.words.filter((w) => used.includes(w) || used.includes(field.joined)).join(' '));

// Do these words include a company's main name? Without this rule "Tata Steel" would list every steel company.
// A guessed main name needs a second word to back it up.
const hasMainName = (rest, index) => rest.some((t) => t.length >= 4 && (rest.length > 1 || isProper(t, index))
  && [...matchWord(t, index).keys()].some((w) => index.joined.has(w) || index.cores.some((c) => c.brand === w)));

// Nothing fits everything typed. First ignore the state, then leave out unknown words, then words that only fit as a typo.
function nearest(read, numberParts, index) {
  for (const [step, worst] of [Infinity, TYPO, INSIDE].entries()) {
    const rest = read.rest.filter((t) => levelOf(t, index) <= worst);
    const dropped = read.rest.filter((t) => !rest.includes(t));
    if (step === 0 ? !read.state || !rest.length : !dropped.length || !hasMainName(rest, index) || (worst === INSIDE && rest.length < 2)) continue;
    for (const state of read.state ? [read.state, undefined] : [undefined]) {
      const results = searchNames({ ...read, rest, state }, numberParts, index);
      if (results.length) return { results, rest, state, noneIn: state ? undefined : read.state, dropped: [...new Set(dropped)] };
    }
  }
}

// Closest names: only when the main word is recognised, so "Reliance Steels" suggests nothing.
function suggestNames(rest, index) {
  const spans = readSpans(rest, index);
  const typed = rest.join('');
  return index.cores
    .filter((c) => spans.some((bySize, i) => bySize.some((m, n) => m.has(c.brand) && rest.slice(i, i + n + 1).join('').length >= 4)))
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

// kind: empty | unreadable | long | short | small | city | found | none | noNumber
// With "found", these say what the page must admit to:
//   about: the name searched for   guesses: names, if the spelling was corrected   cities, dropped: words left out   noneIn: a typed state with none
export function search(query, index) {
  const answer = (kind, more = {}) => ({ kind, about: '', results: [], names: [], closest: [], unknown: [], guesses: [], cities: [], dropped: [], ...more });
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
  if (!read.rest.length && !read.state && !numberParts.length) return answer(read.cities.length ? 'city' : 'small');
  let used = read, results = searchNames(read, numberParts, index);

  // Still typing the last word ("manthan logistics priv", "... kera")? Don't flash "no match".
  for (const n of [1, 2]) {
    if (results.length || read.state || tokens.length <= n) break;
    const tail = tokens.slice(-n).join('');
    if (['private', 'limited', 'india', ...index.states.map((s) => tidy(s).replace(/ /g, ''))].some((w) => w.startsWith(tail))) {
      const earlier = readQuery(tokens.slice(0, -n), index);
      if (earlier.rest.length) { used = earlier; results = searchNames(earlier, numberParts, index); }
    }
  }
  const near = !results.length && nearest(read, numberParts, index);
  if (near) { used = { ...near, cities: read.cities }; results = near.results; }
  if (results.length) {
    const labels = [...new Set(results.map((r) => r.label))];
    return answer('found', {
      results, state: used.state, noneIn: used.noneIn, cities: used.cities, dropped: used.dropped ?? [],
      about: labels.length === 1 ? labels[0] : title(used.rest.join(' ')),
      guesses: results[0].guessed ? labels.slice(0, 6) : [],
    });
  }
  return answer('none', { names: suggestNames(read.rest, index), unknown: [...new Set(read.rest)].filter((t) => levelOf(t, index) === Infinity) });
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
