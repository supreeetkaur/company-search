// Run everything:  node test.js
// Run one part:    node test.js searches | names | typos   (the parts are independent, so they can run side by side)
// Run a share:     node test.js typos 1/4   (the typo part is the slow one; 1/4 to 4/4 together cover all of it)
// The right answers below were looked up in companies.csv by hand, not produced by the search.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv, buildIndex, search, applyFilters, mistakes, groupByName, CITIES } from './search.js';

const companies = parseCsv(readFileSync(new URL('./companies.csv', import.meta.url), 'utf8'));
const index = buildIndex(companies);
const find = (q, states = [], statuses = []) => {
  const a = search(q, index);
  return { ...a, results: applyFilters(a.results, new Set(states), new Set(statuses)) };
};
const last6 = (a) => a.results.map((r) => r.company.number.slice(-6));
const names = (a) => a.results.map((r) => r.company.name);

const only = process.argv[2];
const [share, shares] = (process.argv[3] ?? '1/1').split('/').map(Number);
let failed = 0, ran = 0, part;
function test(label, fn) {
  if (only && only !== part) return;
  ran++;
  try { fn(); console.log('pass ', label); } catch (e) { failed++; console.log('FAIL ', label, '\n      ', e.message.split('\n').slice(0, 12).join('\n       ')); }
}
const same = (q, expected, ...f) => assert.deepEqual(last6(find(q, ...f)), expected);

part = 'searches'; // the 20 agreed searches
test(' 1 exact full name', () => same('Bluepeak Infra India Limited', ['100137', '150690', '173706']));
test(' 2 name shared by many, Active first', () => {
  same('manthan logistics', ['147813', '157129', '100685', '104110', '137675', '125756', '175761']);
  assert.ok(find('manthan logistics').results.slice(0, 4).every((r) => r.company.status === 'Active'));
});
test(' 3 spelling mistake', () => same('vasundhara chemicals', ['109316', '133291', '165897', '112741', '155485']));
test(' 4 capitals, part of a word, pvt ltd', () => same('KAVERI trading pvt ltd', ['165760', '155348', '101370', '161650', '129592', '100274']));
test(' 5 extra space', () => same('blue peak software', ['157677', '108357', '101507', '126441']));
test(' 6 missing space', () => assert.deepEqual(last6(find('girnarinfra')).sort(), ['103562', '111371', '141237']));
test(' 7 word order, current before old', () => {
  same('foods nilgirica', ['102466', '148498', '122468']);
  assert.deepEqual(find('foods nilgirica').results.map((r) => r.matchedOld), [false, false, true]);
});
test(' 8 old name only', () => {
  same('harbourly infra', ['154115']);
  assert.equal(find('harbourly infra').results[0].matchedOld, true);
});
test(' 9 old name shared by three', () => {
  same('rangoliya steels', ['103973', '155348', '142196', '157266']);
  assert.deepEqual(find('rangoliya steels').results.map((r) => r.matchedOld), [false, true, true, true]);
});
test('10 old name with a typo', () => { same('evreline foods', ['100411']); assert.ok(find('evreline foods').results[0].matchedOld); });
test('11 full number', () => same('U67404TN1997PTC113974', ['113974']));
test('12 last six digits', () => same('113974', ['113974']));
test('13 number with spaces, small letters', () => same('u67404 tn1997 ptc 113974', ['113974']));
test('14 number with a mistake is not passed off as a match', () => {
  const a = find('U67404TN1997PTC113947');
  assert.equal(a.kind, 'noNumber'); assert.equal(a.results.length, 0);
  assert.deepEqual(a.closest.map((r) => r.company.number), ['U67404TN1997PTC113974']);
});
test('15 india = (India)', () => same('tarangini chemicals india', ['120961', '120139', '104247', '147676', '180282']));
test('16 filters', () => same('yashodeep agro', ['102055', '180419'], ['Rajasthan'], ['Active']));
test('17 filters hide the only match', () => { same('jaldhara steels', [], ['Delhi']); same('jaldhara steels', ['169870']); });
test('18 real words, no such company', () => {
  const a = find('nilgirica software');
  assert.equal(a.kind, 'none'); assert.ok(a.names.length && a.names.every((n) => n.label.startsWith('Nilgirica')));
});
test('19 nothing close, no fake suggestions', () => {
  const a = find('reliance industries');
  assert.equal(a.kind, 'none'); assert.deepEqual(a.names, []);
});
test('20 strange input', () => {
  for (const [q, kind] of [['', 'empty'], ['   ', 'empty'], ['pvt ltd', 'small'], ['a'.repeat(5000), 'long'], ['🙂🙂', 'unreadable'],
    ['मंथन', 'unreadable'], ['%%%', 'unreadable'], ['<script>alert(1)</script>', 'none'], ['constructor __proto__', 'none'], ['12', 'short'], ['999999', 'noNumber']]) {
    assert.equal(find(q).kind, kind, `"${q.slice(0, 30)}"`);
  }
});

// State typed in the box, half-typed words, everyday spellings
test('state in the box', () => {
  same('manthan logistics kerala', ['137675']); same('manthan logistics kerela', ['137675']);
  same('up devgiri agro', ['136853', '109727']); same('kaveriya trading tamil nadu', ['100274']);
  assert.equal(find('west bengal').results.length, 57);
});
test('no "no match" flashes while typing', () => {
  for (const q of ['manthan logistics private limited', 'vasundhra foods west bengal', 'kaveriya trading india', 'bluepeak infra kerala', 'chandika textiles uttar pradesh']) {
    const from = q.indexOf(' ', q.indexOf(' ') + 1);
    const bad = [];
    for (let i = 1; i <= q.length; i++) if (find(q.slice(0, i)).kind !== 'found' && !(q.includes('bluepeak') && i > from + 4)) bad.push(q.slice(0, i));
    assert.deepEqual(bad, []);
  }
});
test('everyday spellings', () => {
  for (const [q, brand] of [['zefirus electricals', 'Zephyrus'], ['sahyadri foods', 'Sahyadriya'], ['west brook steels', 'Westbrooke'], ['jal dhara agro', 'Jaldhara'],
    ['yashodip agro', 'Yashodeep'], ['udyan textiles', 'Udayan'], ['m/s girnar infra (p) ltd', 'Girnar'], ['quilon steel', 'Quillon'], ['manthanlogisticspvtltd', 'Manthan'],
    ['parwati trading', 'Parvatiya'], ['mantan logistiks', 'Manthan'], ['arohan foods privte limted', 'Aarohan'], ['harborly foods', 'Harbourly']]) {
    assert.ok(names(find(q))[0]?.startsWith(brand), `${q} -> ${names(find(q))[0]}`);
  }
});
test('well-known real companies never match', () => {
  const wrong = ['Tata Steel', 'Infosys', 'Wipro', 'Adani Infra', 'Mahindra Logistics', 'Reliance Trading', 'Godrej Agro', 'Airtel', 'Bajaj Electricals', 'Sun Healthcare',
    'Cipla', 'Larsen Infra', 'Havells', 'Dabur Foods', 'ITC Foods', 'Maruti', 'Birla Chemicals', 'Vedanta', 'Zomato', 'Patanjali Foods', 'Amul', 'Raymond Textiles', 'Britannia']
    .filter((q) => find(q).kind !== 'none' || find(q).names.length).map((q) => `${q} -> ${names(find(q))[0] ?? find(q).names[0].label}`);
  assert.deepEqual(wrong, []);
});

// "Did you mean": what the page must admit to when nothing fits exactly
const VASUNDHRA = ['109316', '133291', '165897', '112741', '155485'], MANTHAN = ['147813', '157129', '100685', '104110', '137675', '125756', '175761'];
const admits = (q) => { const { guesses, cities, dropped, noneIn } = find(q); return { guesses, cities, dropped, noneIn }; };
const nothing = { guesses: [], cities: [], dropped: [], noneIn: undefined };
test('did you mean: a corrected spelling is named, with its results', () => {
  for (const q of ['vasundhara chemicals', 'vsundhra chmcls', 'vasundara kemicals']) { same(q, VASUNDHRA); assert.deepEqual(admits(q), { ...nothing, guesses: ['Vasundhra Chemicals'] }, q); }
  assert.deepEqual(find('harborly infra').guesses, ['Harbourly Infra']); // an old name
  assert.deepEqual(find('manthan agra').guesses, ['Manthan Agro']); // why Agra is not in the city list
});
test('did you mean: a word that is in no name is left out and named', () => {
  same('vasundhara chemicals xyzzy', VASUNDHRA); same('manthan logistics xyzzy', MANTHAN);
  assert.deepEqual(admits('manthan logistics xyzzy'), { ...nothing, dropped: ['xyzzy'] });
  assert.equal(find('vasundhara chemicals xyzzy').about, 'Vasundhra Chemicals');
  same('manthan logistics privet limited', ['137675', ...MANTHAN.filter((n) => n !== '137675')]); // "limited" puts the Limited company first
});
test('did you mean: real words that are never together give names to click', () => {
  for (const q of ['nilgirica software', 'nilgirica sftware']) { const a = find(q); assert.equal(a.kind, 'none'); assert.ok(a.names.length > 1 && a.names.every((n) => n.label.startsWith('Nilgirica ') && find(n.label).kind === 'found')); }
});
test('did you mean: nothing close shows no companies, also while typing', () => {
  for (const full of ['google', 'asdfgh', 'tata steel', 'reliance steels', 'reliance industries', 'sun chemicals', 'mahindra logistics', 'adani infra', 'godrej agro', 'cipla mumbai']) {
    const from = full.includes(' ') ? full.indexOf(' ') : full.length;
    for (let i = from; i <= full.length; i++) { const a = find(full.slice(0, i)); assert.equal(a.kind, 'none', full.slice(0, i)); assert.deepEqual(a.names, [], full.slice(0, i)); }
  }
});
test('one letter repeated finds nothing', () => {
  for (const l of 'abcdefghijklmnopqrstuvwxyz') for (const n of [4, 5, 8, 99]) {
    const a = find(l.repeat(n)); assert.equal(a.kind, 'none', `${l} x ${n}`); assert.deepEqual(a.names, [], `${l} x ${n}`);
  }
  same('manthan xxxxx', last6(find('manthan'))); assert.deepEqual(find('manthan xxxxx').guesses, ['Manthan']);
});
test('did you mean: words typed without vowels', () => {
  const missed = [...index.words].filter((w) => find(w[0] + w.slice(1).replace(/[aeiou]/g, '')).about?.toLowerCase() !== w);
  console.log(`      ${index.words.size - missed.length} of ${index.words.size} found, missed: ${missed.join(', ')}`);
  assert.ok(missed.length <= 5);
});
test('cities: none is a word in a company name', () => {
  assert.deepEqual([...CITIES].filter((c) => index.words.has(c) || index.joined.has(c)), []);
});
test('cities: left out and named, for every city in the list', () => {
  const manthan = last6(find('manthan'));
  for (const c of CITIES) {
    assert.equal(find(c).kind, 'city', c); same(`manthan ${c}`, manthan); assert.equal(find(`manthan ${c}`).cities.length, 1, c);
    for (let i = 4; i < c.length; i++) assert.deepEqual(find(`manthan ${c.slice(0, i)}`).guesses, [], c.slice(0, i)); // no wrong guess while typing it
  }
  assert.deepEqual(admits('manthan chennai'), { ...nothing, cities: ['Chennai'] });
  assert.deepEqual(admits('manthan logistics navi mumbai'), { ...nothing, cities: ['Navi Mumbai'] });
  assert.deepEqual(admits('vasundhara chemicals chennai'), { ...nothing, guesses: ['Vasundhra Chemicals'], cities: ['Chennai'] });
});
test('typed state with none shows the other states; a picked state is respected', () => {
  same('manthan logistics gujarat', MANTHAN); assert.deepEqual(admits('manthan logistics gujarat'), { ...nothing, noneIn: 'Gujarat' });
  same('manthan logistics', [], ['Gujarat']); same('manthan logistics gujarat', [], ['Gujarat']);
  assert.deepEqual(admits('manthan logistics kerala'), nothing);
});

test('every kind of answer has all the parts the page reads', () => {
  const parts = Object.keys(find('google')).sort();
  for (const q of ['', '🙂', 'a'.repeat(200), '12', 'pvt ltd', 'chennai', '999999', '113974', 'U67404TN1997PTC113974', 'manthan', 'kerala']) {
    const a = find(q); for (const k of parts) assert.ok(a[k] !== undefined, `"${q.slice(0, 20)}" has no ${k}`);
  }
});

// The CSV itself
const HEAD = 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr';
test('a broken CSV says what is wrong', () => {
  assert.throws(() => parseCsv(`${HEAD}\nU1,A Ltd,,Delhi,2001-01-01,Active,100000\nU2,B, C Ltd,,Delhi,2001-01-01,Active,100000`), /Row 3 has 8 values instead of 7/);
  assert.throws(() => parseCsv('<!doctype html><p>Not found</p>'), /column “company_number” is missing/);
});
test('statuses come from the CSV, including a new one', () => {
  assert.deepEqual(index.statuses, ['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation']);
  assert.ok(buildIndex(parseCsv(`${HEAD}\nU1,A Ltd,,Delhi,2001-01-01,Dormant,100000`)).statuses.includes('Dormant'));
});

part = 'names'; // whole-list sweeps
const brands = [...new Set(companies.map((c) => c.name.split(' ')[0]))];
const trades = [...new Set(companies.map((c) => c.name.split(' ')[1]))];
test(`every first word x every trade (${brands.length * trades.length} searches) returns exactly what is in the CSV`, () => {
  for (const b of brands) for (const t of trades) {
    const want = companies.filter((c) => c.name.startsWith(`${b} ${t} `) || c.oldName.startsWith(`${b} ${t} `)).map((c) => c.number).sort();
    assert.deepEqual(find(`${b} ${t}`).results.map((r) => r.company.number).sort(), want, `${b} ${t}`);
    if (want.length) assert.deepEqual(admits(`${b} ${t}`), nothing, `${b} ${t}`); // an exact match never shows a message
  }
});
test('every full name puts a company with that name first; every number finds only itself', () => {
  for (const c of companies) {
    assert.deepEqual(admits(c.name), nothing, c.name);
    assert.equal(names(find(c.name))[0].replace(/[()]/g, ''), c.name.replace(/[()]/g, ''));
    assert.deepEqual(find(c.number).results.map((r) => r.company), [c]);
    if (c.oldName) assert.ok(find(c.oldName).results.some((r) => r.company === c), c.oldName);
  }
});
part = 'typos';
test('any one-letter mistake in the first word still finds every right company', () => {
  let total = 0; const bad = [];
  for (const b of brands.filter((_, i) => i % shares === share - 1)) {
    const c = companies.find((x) => x.name.startsWith(b)); const t = c.name.split(' ')[1]; const w = b.toLowerCase();
    const typos = new Set();
    for (let i = 0; i < w.length; i++) {
      typos.add(w.slice(0, i) + w.slice(i + 1));
      if (i) typos.add(w.slice(0, i - 1) + w[i] + w[i - 1] + w.slice(i + 1));
      for (const l of 'abcdefghijklmnopqrstuvwxyz') { typos.add(w.slice(0, i) + l + w.slice(i + 1)); typos.add(w.slice(0, i) + l + w.slice(i)); }
    }
    const want = last6(find(`${b} ${t}`)).join();
    for (const y of typos) { total++; if (last6(find(`${y} ${t}`)).join() !== want) bad.push(`${y} ${t}`); }
  }
  console.log(`      ${total - bad.length} of ${total} typos handled`, bad.slice(0, 8));
  assert.ok(bad.length / total < 0.005);
});
part = 'searches';
test('a corrected spelling is marked as a guess, a proper match is not', () => {
  assert.equal(find('vasundhara chemicals').results[0].guessed, true);
  for (const q of ['manthan logistics', 'kaveri trading', 'blue peak software', 'girnarinfra']) assert.equal(find(q).results[0].guessed, false, q);
  assert.deepEqual(find('<script>alert</script>').unknown, ['script', 'alert']);
});
test('letter-mistake counter', () => { assert.equal(mistakes('argo', 'agro').whole, 1); assert.equal(mistakes('abc', 'abc').whole, 0); });
test('old-name warning only where the old name is another company’s current name', () => {
  const warned = (list) => [...buildIndex(list).oldNameTaken].map((c) => c.number);
  const real = warned(companies);
  assert.equal(real.length, 53); // counted from the CSV separately
  assert.ok(real.includes('U16488TG1997PTC100685')); // Harbourly Electricals Private Limited, now someone else
  assert.ok(real.includes('U79530TN2001PTC112330')); // written "Parvatiya Agro Pvt Ltd"
  const co = (number, name, oldName) => ({ number, name, oldName, state: 'Delhi', incorporated: '2000-01-01', status: 'Active', capital: 100000 });
  assert.deepEqual(warned([co('1', 'New Private Limited', 'Old Pvt Ltd'), co('2', 'Old Limited', '')]), []); // Limited is a different company
  assert.deepEqual(warned([co('1', 'Same Private Limited', 'Same Pvt Ltd')]), []); // its own name, not another company's
  assert.deepEqual(warned([co('1', 'New Private Limited', 'Old Pvt Ltd'), co('2', 'Old Private Limited', '')]), ['1']);
});
test('same names are grouped together', () => assert.equal(groupByName(find('manthan logistics').results)[0].length, 5));

test('fast enough to run on every key press', () => {
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) find('vasundhara kemicals pvt ltd');
  const ms = (performance.now() - t0) / 20;
  const t1 = performance.now(); find('mnthan lgistics '.repeat(6)); const worst = performance.now() - t1;
  console.log(`      typical ${ms.toFixed(1)} ms, worst ${worst.toFixed(0)} ms`);
  assert.ok(ms < 30 && worst < 100);
});

if (!ran) { failed = 1; console.log('No tests ran. Check the part name.'); }
console.log(failed ? `\n${failed} FAILED` : '\nAll passed'); process.exitCode = failed ? 1 : 0;
