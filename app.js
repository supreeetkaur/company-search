// The page: reads the box and filters, asks search.js for the answer, draws it.
import { parseCsv, buildIndex, search, applyFilters, browseAll, groupByName } from './search.js';

const PAGE = 25;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
const companies = (n) => plural(n, 'company', 'companies');
const short = (s) => (s.length > 60 ? `${s.slice(0, 60)}…` : s);

let index, limit = PAGE, announceTimer;
const filters = {
  state: { all: 'All states', many: 'states', picked: new Set() },
  status: { all: 'All statuses', many: 'statuses', picked: new Set() },
};

const rupees = (n) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} crore` : `₹${n / 1e5} lakh`);
const fullDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const statusClass = (s) => s.toLowerCase().replace(/ /g, '-');

const FACTS = [
  ['State', 'state', (c) => c.state],
  ['Status', 'status', (c) => c.status],
  ['Incorporated', 'year', (c) => c.incorporated.slice(0, 4)],
  ['Paid-up capital', 'capital', (c) => rupees(c.capital)],
  ['Company number', 'number', (c) => c.number],
];

function rowHtml({ company: c, matchedOld }, group) {
  const compare = group.length > 1;
  const facts = FACTS.map(([label, key, get]) => {
    const differs = compare && group.some((g) => get(g.company) !== get(c));
    const tone = compare ? (differs ? ' differs' : ' same') : '';
    const value = key === 'status' ? `<span class="badge ${statusClass(c.status)}">${esc(c.status)}</span>` : esc(get(c));
    return `<span class="fact ${key}${tone}"><span class="k">${label}</span><span class="v">${value}</span></span>`;
  }).join('');
  const old = c.oldName && `<span class="old${matchedOld ? ' matched' : ''}">Formerly ${esc(c.oldName)}${matchedOld ? '<span class="why">Your search matched this old name</span>' : ''}</span>`;
  const others = index.sameName.get(c.name) - 1;
  const twins = group.length === 1 && others ? `<span class="old">${plural(others, 'other company has', 'other companies have')} this exact name</span>` : '';
  const record = [
    ['Registered name', esc(c.name)],
    ['Old name', c.oldName ? esc(c.oldName) : 'None on record'],
    ['Company number', `<span class="num">${esc(c.number)}</span> <button type="button" class="copy" data-copy="${esc(c.number)}">Copy company number</button>`],
    ['Incorporated', fullDate(c.incorporated)],
    ['Status', esc(c.status)],
    ['State', esc(c.state)],
    ['Paid-up capital', `₹${c.capital.toLocaleString('en-IN')}`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  return `<li><details class="row"><summary><span class="who"><span class="name">${esc(c.name)}</span>${old}${twins}</span>${facts}</summary><dl class="record">${record}</dl></details></li>`;
}

function listHtml(results) {
  const groups = groupByName(results);
  let shown = 0, html = '';
  for (const g of groups) {
    if (shown >= limit) break; // a group is never cut in half
    shown += g.length;
    const total = index.sameName.get(g[0].company.name);
    const rows = g.map((r) => rowHtml(r, g)).join('');
    if (g.length === 1) { html += `<ul>${rows}</ul>`; continue; }
    const note = g.length === total ? `${total} companies have this exact name.` : `Showing ${g.length} of ${total} companies with this exact name.`;
    html += `<div class="group"><div class="group-head"><h3>${esc(g[0].company.name)}</h3><p>${note} What differs is in bold.</p></div><ul class="alike">${rows}</ul></div>`;
  }
  const head = `<div class="head" aria-hidden="true"><span>Company</span>${FACTS.map(([l, k]) => `<span class="${k}">${l}</span>`).join('')}</div>`;
  const left = results.length - shown;
  return `<div class="list">${head}${html}</div>${left > 0 ? `<button type="button" class="more" data-more>Show more (${left} left)</button>` : ''}`;
}

const EXAMPLES = [
  ['Part of a name', 'manthan logistics'],
  ['A spelling mistake', 'vasundhara chemicals'],
  ['An old name', 'harbourly infra'],
  ['A company number', 'U67404TN1997PTC113974'],
  ['Just the last 6 digits', '113974'],
];
const examplesHtml = `<h2>Try one of these</h2><dl class="examples">${EXAMPLES.map(([k, q]) =>
  `<div><dt>${k}</dt><dd><button type="button" class="link" data-search="${q}">${q}</button></dd></div>`).join('')}</dl>
  <p class="hint">Or pick a state or status above to browse the list.</p>`;

const message = (title, body, extra = '') => ({ say: title, html: `<div class="message"><h2>${title}</h2>${body.map((b) => `<p>${b}</p>`).join('')}${extra}</div>` });
const filtersOn = () => filters.state.picked.size + filters.status.picked.size > 0;
const clearButton = '<button type="button" class="link" data-clear>Clear filters</button>';
const filterWords = () => [...filters.state.picked, ...filters.status.picked].map(esc).join(', ');

function view() {
  const typed = $('q').value.trim();
  const a = search(typed, index);
  const quoted = `“${esc(short(typed))}”`;

  if (a.kind === 'empty' && !filtersOn()) return { say: '', html: examplesHtml };
  if (a.kind === 'empty' || a.kind === 'found') {
    const all = a.kind === 'empty' ? browseAll(index) : a.results;
    const results = applyFilters(all, filters.state.picked, filters.status.picked);
    if (results.length) {
      const guess = results[0].guessed ? `<p class="guess">Nothing is spelled exactly like ${quoted}. These are the closest spellings.</p>` : '';
      const say = `${companies(results.length)}${a.state ? ` in ${a.state}` : ''}`;
      return { say, html: `<div class="bar"><h2 class="count">${say}</h2>${filtersOn() ? clearButton : ''}</div>${guess}${listHtml(results)}` };
    }
    return a.kind === 'empty'
      ? message('No companies fit these filters', [`You picked: ${filterWords()}.`], clearButton)
      : message(`No match for ${quoted} with these filters`, [`You picked: ${filterWords()}. Without the filters, ${companies(all.length)} ${all.length === 1 ? 'matches' : 'match'}.`], clearButton);
  }
  if (a.kind === 'unreadable') return message('We can’t search for that', ['Use English letters or numbers, for example “manthan logistics”.']);
  if (a.kind === 'long') return message('That’s too long to be a company name', ['Try just the main two words of the name, or the company number.']);
  if (a.kind === 'short') return message('Type at least 3 characters of the number', ['The last 6 digits are enough to find one company.']);
  if (a.kind === 'small') return message('Add a more specific word', [`Nearly every company has words like ${quoted} in its name. Add the main word, for example “manthan”.`]);
  if (a.kind === 'noNumber') {
    return a.closest.length
      ? message(`No company has the number ${quoted}`, ['The closest number is below. Check every character before you rely on it.'], listHtml(a.closest))
      : message(`No company has the number ${quoted}`, ['Check it for a missing or swapped digit, or search by name instead.']);
  }

  // Nothing matches: say why, then what to try.
  const why = [];
  if (a.elsewhere) why.push(`There is no such company in ${esc(a.state)}, but ${companies(a.elsewhere)} in other states ${a.elsewhere === 1 ? 'matches' : 'match'}.`);
  else if (a.unknown.length && a.unknown.length < 4) why.push(`No company name here has ${a.unknown.map((w) => `“${esc(short(w))}”`).join(' or ')} in it.`);
  else if (!a.unknown.length && a.names.length) why.push('These words are in the list, but never together in one company name.');
  const next = a.elsewhere
    ? `<button type="button" class="link" data-search="${esc(a.withoutState)}">Search all states</button>`
    : a.names.length
      ? `<h3>Closest names</h3><ul class="names">${a.names.map((n) => `<li><button type="button" class="link" data-search="${esc(n.label)}">${esc(n.label)}</button> <span>${companies(n.count)}</span></li>`).join('')}</ul>`
      : '<h3>What to try next</h3><ul class="tips"><li>Type only the first word of the name</li><li>Try the name the company had before</li><li>Use the company number, or just its last 6 digits</li></ul>';
  return message(`No match for ${quoted}`, why, next + (filtersOn() ? clearButton : ''));
}

function draw() {
  const { say, html } = view();
  $('output').innerHTML = html;
  $('clear-q').hidden = !$('q').value;
  clearTimeout(announceTimer); // screen readers hear the result once typing pauses
  announceTimer = setTimeout(() => { $('announce').innerHTML = say; }, 500);
}
const redraw = () => { limit = PAGE; draw(); };

function drawFilterLabels() {
  for (const [key, f] of Object.entries(filters)) {
    const picked = [...f.picked];
    $(`${key}-value`).textContent = picked.length === 0 ? f.all : picked.length === 1 ? picked[0] : `${picked.length} ${f.many}`;
    $(`${key}-filter`).classList.toggle('on', picked.length > 0);
  }
}

function setUpFilter(key, options) {
  const box = $(`${key}-filter`), f = filters[key];
  box.querySelector('fieldset').insertAdjacentHTML('beforeend', options.map((o) => `<label><input type="checkbox" value="${esc(o)}"><span>${esc(o)}</span></label>`).join(''));
  box.addEventListener('change', (e) => {
    f.picked[e.target.checked ? 'add' : 'delete'](e.target.value);
    drawFilterLabels(); redraw();
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.open) { box.open = false; box.querySelector('summary').focus(); } });
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) box.open = false; });
  document.addEventListener('click', (e) => { if (!box.contains(e.target)) box.open = false; });
}

async function copy(button) {
  let text = 'Copied';
  try { await navigator.clipboard.writeText(button.dataset.copy); } catch { text = 'Couldn’t copy. Select the number instead'; }
  button.textContent = text;
  $('announce').textContent = text;
  setTimeout(() => { button.textContent = 'Copy company number'; }, 2000);
}

$('output').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.copy) copy(b);
  else if (b.dataset.search) { $('q').value = b.dataset.search; redraw(); $('q').focus({ preventScroll: true }); scrollTo({ top: 0 }); }
  else if ('clear' in b.dataset) {
    for (const f of Object.values(filters)) f.picked.clear();
    document.querySelectorAll('.filter input').forEach((i) => { i.checked = false; });
    drawFilterLabels(); redraw(); $('q').focus({ preventScroll: true });
  } else if ('more' in b.dataset) {
    const seen = document.querySelectorAll('.row').length;
    limit = seen + PAGE; draw();
    document.querySelectorAll('.row > summary')[seen]?.focus({ preventScroll: true });
  } else if ('retry' in b.dataset) start();
});
$('q').addEventListener('input', () => { if (index) redraw(); });
$('clear-q').addEventListener('click', () => { $('q').value = ''; if (index) redraw(); $('q').focus(); });
$('form').addEventListener('submit', (e) => { e.preventDefault(); if (matchMedia('(pointer: coarse)').matches) $('q').blur(); }); // hides the phone keyboard

async function start() {
  try {
    const res = await fetch('companies.csv');
    if (!res.ok) throw new Error(`companies.csv: ${res.status}`);
    const built = buildIndex(parseCsv(await res.text()));
    if (!index) {
      setUpFilter('state', built.states);
      setUpFilter('status', ['Active', 'Under Liquidation', 'Strike Off', 'Amalgamated']);
    }
    index = built;
    draw();
  } catch (err) {
    console.error(err);
    $('output').innerHTML = message('The company list didn’t load', ['Check your internet connection and try again.'], '<button type="button" class="link" data-retry>Try again</button>').html;
  }
}
start();
