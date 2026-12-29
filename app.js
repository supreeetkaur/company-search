// The page: reads the box and filters, asks search.js for the answer, draws it.
import { parseCsv, buildIndex, search, applyFilters, browseAll, groupByName } from './search.js';

const PAGE = 25;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const plural = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
const companies = (n) => plural(n, 'company', 'companies');
const quoteAll = (words, joiner = 'conjunction') => new Intl.ListFormat('en-GB', { type: joiner }).format(words.map((w) => `“${esc(short(w))}”`));
const short = (s) => (s.length > 60 ? `${s.slice(0, 60)}…` : s);

let index, limit = PAGE, announceTimer;
const filters = {
  state: { name: 'State', of: (c) => c.state, picked: new Set() },
  status: { name: 'Status', of: (c) => c.status, picked: new Set() },
};

const rupees = (n) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} crore` : `₹${n / 1e5} lakh`);
const fullDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const statusClass = (s) => s.toLowerCase().replace(/ /g, '-');

const FACTS = {
  state: (c) => c.state,
  status: (c) => c.status,
  year: (c) => c.incorporated.slice(0, 4),
  capital: (c) => rupees(c.capital),
};

// Every detail of a company, in the order shown when a row is opened and in the comparison.
const DETAILS = [
  ['Name', (c) => esc(c.name)],
  ['Old name', (c) => (c.oldName ? esc(c.oldName) : 'None on record')],
  ['Company number', (c) => `<span class="num">${esc(c.number.slice(0, 8))}<wbr>${esc(c.number.slice(8, 15))}<wbr>${esc(c.number.slice(15))}</span>`], // where it may wrap
  ['State', (c) => esc(c.state)],
  ['Status', (c) => badge(c)],
  ['Incorporated', (c) => fullDate(c.incorporated)],
  ['Paid-up capital', (c) => `${rupees(c.capital)} <small>₹${c.capital.toLocaleString('en-IN')}</small>`],
];
const badge = (c) => `<span class="badge ${statusClass(c.status)}">${esc(c.status)}</span>`;

function rowHtml({ company: c, matchedOld }, group) {
  const fact = (key, label) => {
    const get = FACTS[key];
    const differs = group.some((g) => get(g.company) !== get(c)); // bold means "this differs", colour means the status
    const value = key === 'status' ? badge(c) : esc(get(c));
    return `<span class="fact ${key}${differs ? ' differs' : ''}"><span class="k">${label}</span> ${value}</span>`;
  };
  const old = c.oldName && `<span class="old${matchedOld ? ' matched' : ''}">Formerly ${esc(c.oldName)}${matchedOld ? '<span class="why">Your search matched this old name</span>' : ''}${index.oldNameTaken.has(c) ? '<span class="taken">Careful: now another company’s name</span>' : ''}</span>`;
  const others = index.sameName.get(c.name) - 1;
  const twins = group.length === 1 && others ? `<span class="old">${plural(others, 'other company has', 'other companies have')} this exact name</span>` : '';
  const copyButton = `<button type="button" class="copy" data-copy="${esc(c.number)}">Copy number</button>`;
  const record = DETAILS.map(([label, get]) => `<div><dt>${label}</dt><dd>${get(c)}${label === 'Company number' ? copyButton : ''}</dd></div>`).join('');
  const pick = `<label class="pick"><input type="checkbox" data-pick="${esc(c.number)}" aria-label="Compare ${esc(c.name)}, ${esc(c.number)}"${picks.includes(c) ? ' checked' : ''}></label>`; // beside the row, not inside it, so ticking never opens the row
  return `<li>${pick}<details class="row"><summary>
    <span class="who"><span class="name">${esc(c.name)}</span><span class="num">${esc(c.number)}</span>${twins}${old}</span>
    <span class="line">${fact('state', 'State')}${fact('status', 'Status')}</span>
    <span class="line">${fact('year', 'Incorporated')}${fact('capital', 'Capital')}</span>
  </summary><dl class="record">${record}</dl></details></li>`;
}

function listHtml(results) {
  const groups = groupByName(results);
  let shown = 0, html = '';
  let dot = '<button type="button" class="dot" popovertarget="guide-3" aria-label="Guide 3: how to tell companies with the same name apart">3</button>'; // first group only
  for (const g of groups) {
    if (shown >= limit) break; // a group is never cut in half
    shown += g.length;
    const total = index.sameName.get(g[0].company.name);
    const rows = g.map((r) => rowHtml(r, g)).join('');
    if (g.length === 1) { html += `<ul>${rows}</ul>`; continue; }
    const note = g.length === total ? `${total} companies have this exact name.` : `Showing ${g.length} of ${total} companies with this exact name.`;
    html += `<div class="group"><div class="group-head"><h3>${esc(g[0].company.name)}</h3><p>${note} What differs is in bold.</p>${dot}</div><ul class="alike">${rows}</ul></div>`;
    dot = '';
  }
  const head = '<div class="head" aria-hidden="true"><span>Company</span><span>State</span><span>Status</span><span>Incorporated</span><span class="capital">Paid-up capital</span></div>';
  const left = results.length - shown;
  return `<div class="list">${head}${html}</div>${left > 0 ? `<button type="button" class="more" data-more>Show more (${left} left)</button>` : ''}`;
}

// The line above the list. It describes the sorting in search.js, so change both together.
function orderHtml(a, results) {
  if (results.length < 2) return '';
  if (a.kind === 'empty') return '<p class="order">Sorted by name, A to Z.</p>';
  const names = groupByName(results).length;
  const together = names > 1 && names < results.length ? ' Same names stay together.' : '';
  return `<p class="order">Sorted: ${results[0].label ? 'closest name first, then active' : 'active first'}, then newest.${together}</p>`; // no label: only a number or a state was typed
}

const examplesHtml = `<h3>Try one of these</h3><div class="try">${$('try').innerHTML}</div>`;

const nameButtons = (names, after = '') => names.map((n) => `<button type="button" class="link" data-search="${esc(n)}">${esc(n)}${after}</button>`);

// What we changed or left out to get these results. Empty when everything typed was found.
function notes(a, shown) {
  const about = esc(short(a.about)), lines = [];
  if (a.dropped.length) lines.push(`We couldn’t find ${quoteAll(a.dropped)}, so these are results for ${about}.`);
  else if (a.guesses.length === 1) lines.push(`Did you mean ${nameButtons(a.guesses, '?')}`);
  else if (a.guesses.length) lines.push(`Did you mean one of these? <span class="options">${nameButtons(a.guesses).join('')}</span>`);
  if (a.noneIn) lines.push(`No ${about} in ${esc(a.noneIn)}. ${shown === 0 ? '' : shown === 1 ? 'Here is 1 in another state.' : `Here are ${shown.toLocaleString('en-IN')} in other states.`}`);
  if (a.cities.length) lines.push(`This list has states, not cities, so we left out ${quoteAll(a.cities)}.`);
  return lines;
}

const message = (title, body, extra = '') => ({ say: title, html: `<div class="message"><h2>${title}</h2>${body.map((b) => `<p>${b}</p>`).join('')}${extra}</div>` });
const filtersOn = () => filters.state.picked.size + filters.status.picked.size > 0;
const clearButton = '<button type="button" class="link" data-clear="all">Clear filters</button>';
const filterWords = () => [...filters.state.picked, ...filters.status.picked].map(esc).join(', ');

// Decides what to show: html for the results area, and if there are any, the count and the note above them.
function view(a, typed, all, results) {
  if (a.kind === 'empty' && !filtersOn()) return { say: '', html: '' }; // the start page: only the search box, filters and examples
  const quoted = `“${esc(short(typed))}”`;

  if (a.kind === 'empty' || a.kind === 'found') {
    const lines = notes(a, results.length);
    const note = lines.length ? `<div class="note"><small>Not an exact match</small><div>${lines.map((l) => `<p>${l}</p>`).join('')}</div></div>` : '';
    if (results.length) {
      const count = `${companies(results.length)}${a.state ? ` in ${a.state}` : ''}`;
      return { say: [...lines, count].join(' ').replace(/<[^>]*>/g, ' '), note, count, html: orderHtml(a, results) + listHtml(results) };
    }
    const none = a.kind === 'empty'
      ? message('No companies fit these filters', [`You picked: ${filterWords()}.`], clearButton)
      : message(`No match for ${quoted} with these filters`, [`You picked: ${filterWords()}. Without the filters there ${all.length === 1 ? 'is 1 result' : `are ${all.length} results`}.`], clearButton);
    return { ...none, note };
  }
  if (a.kind === 'unreadable') return message('We can’t search for that', ['Use English letters or numbers, for example “manthan logistics”.']);
  if (a.kind === 'long') return message('That’s too long to be a company name', ['Try just the main two words of the name, or the company number.']);
  if (a.kind === 'short') return message('Type at least 3 characters of the number', ['The last 6 digits are enough to find one company.']);
  if (a.kind === 'small') return message('Add a more specific word', [`Nearly every company has words like ${quoted} in its name. Add the main word, for example “manthan”.`]);
  if (a.kind === 'city') return message('This list has states, not cities', ['Type a company name, or a state such as Maharashtra.'], examplesHtml);
  if (a.kind === 'noNumber') {
    return a.closest.length
      ? message(`No company has the number ${quoted}`, ['The closest number is below. Check every character before you rely on it.'], listHtml(a.closest))
      : message(`No company has the number ${quoted}`, ['Check it for a missing or swapped digit, or search by name instead.']);
  }

  // Nothing matches: say why, then names or examples to click.
  const why = a.unknown.length ? (a.unknown.length < 4 ? [`No company name here has ${quoteAll(a.unknown, 'disjunction')} in it.`] : [])
    : a.names.length ? ['These words are in the list, but never together in one company name.'] : [];
  const next = a.names.length
    ? `<h3>Did you mean one of these?</h3><ul class="names">${a.names.map((n) => `<li>${nameButtons([n.label])} <span>${companies(n.count)}</span></li>`).join('')}</ul>`
    : examplesHtml;
  return message(`No match for ${quoted}`, why, next + (filtersOn() ? clearButton : ''));
}

// The start page shows only the heading, box and examples. style.css does the moving.
const onStart = () => document.documentElement.classList.contains('start');
function setStart(on) {
  const lost = on && $('bar').contains(document.activeElement); // the filters are about to be hidden
  document.documentElement.classList.toggle('start', on);
  if (on) for (const box of $('bar').querySelectorAll('details')) box.open = false;
  if (lost) $('q').focus({ preventScroll: true });
}

function draw() {
  $('guide-3').hidePopover?.(); // its dot is about to be redrawn, or to go
  const typed = $('q').value.trim();
  const a = search(typed, index);
  const all = a.kind === 'empty' ? browseAll(index) : a.results;
  const results = applyFilters(all, filters.state.picked, filters.status.picked);
  const { say, html, note = '', count = '' } = view(a, typed, all, results);
  $('note').innerHTML = note;
  $('count').textContent = count;
  $('output').innerHTML = html;
  setStart(!html);
  $('clear-q').hidden = !$('q').value;
  $('clear-filters').hidden = !filtersOn();
  drawFilter('state', applyFilters(all, new Set(), filters.status.picked), results.length);
  drawFilter('status', applyFilters(all, filters.state.picked, new Set()), results.length);
  clearTimeout(announceTimer); // screen readers hear the result once typing pauses
  announceTimer = setTimeout(() => { $('announce').innerHTML = say; writeLink(a.kind === 'long' ? '' : typed); }, 500);
}

// The web address holds the search and filters, such as ?q=manthan&state=Kerala, so copying it shares them.
// Written once typing pauses, because browsers limit how often the address may change.
function writeLink(typed) {
  const link = new URLSearchParams(typed && { q: typed });
  for (const [key, f] of Object.entries(filters)) for (const value of f.picked) link.append(key, value);
  history.replaceState(null, '', `${location.pathname}${`${link}` && `?${link}`}`);
}
function readLink() {
  const link = new URLSearchParams(location.search);
  $('q').value ||= link.get('q') ?? ''; // unless something was typed while the list was loading
  for (const value of link.getAll('state')) if (index.states.includes(value)) filters.state.picked.add(value);
  for (const value of link.getAll('status')) if (index.statuses.includes(value)) filters.status.picked.add(value);
}

const redraw = () => { limit = PAGE; draw(); };
const update = () => { if (index) redraw(); else setStart(!$('q').value); }; // still loading: move up and say so, and start() draws the answer
const clearFilters = (which = 'all') => { for (const [key, f] of Object.entries(filters)) if (which === key || which === 'all') f.picked.clear(); };

// The count beside each option is how many you would get by ticking only that one, with what is typed and the other filter.
function drawFilter(key, results, showing) {
  const box = $(`${key}-filter`), { name, of, picked } = filters[key];
  const counts = [...box.querySelectorAll('label')].map((label) => [label, results.filter((r) => of(r.company) === label.firstChild.value).length]);
  const most = Math.max(1, ...counts.map(([, n]) => n));
  for (const [label, n] of counts) {
    label.firstChild.checked = picked.has(label.firstChild.value);
    label.querySelector('.n').textContent = n;
    label.style.setProperty('--share', `${(n / most) * 100}%`);
  }
  box.querySelector('summary span').textContent = picked.size === 0 ? name : `${name}: ${picked.size === 1 ? [...picked][0] : `${picked.size} picked`}`;
  box.classList.toggle('on', picked.size > 0);
  box.querySelector('[data-close]').textContent = `Show ${companies(showing)}`;
}

function setUpFilter(key, options) {
  const box = $(`${key}-filter`), { picked } = filters[key];
  box.querySelector('fieldset').insertAdjacentHTML('beforeend', options.map((o) => `<label><input type="checkbox" value="${esc(o)}"><span>${esc(o)}</span> <span class="n"></span></label>`).join(''));
  box.addEventListener('change', (e) => { picked[e.target.checked ? 'add' : 'delete'](e.target.value); redraw(); });
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.open) { box.open = false; box.querySelector('summary').focus(); } });
  box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) box.open = false; });
  document.addEventListener('click', (e) => { if (!box.contains(e.target) || e.target === box) box.open = false; }); // on a phone, box itself is the dimmed page behind the sheet
}

// On a phone: put the keyboard away and bring the results up, unless the page is already moving up from the start.
// On a laptop they are already in view.
function showResults(moving) {
  if (matchMedia('(pointer: coarse), (max-width: 820px)').matches) { $('q').blur(); if (!moving) $('results').scrollIntoView(); }
  else { $('q').focus({ preventScroll: true }); scrollTo({ top: 0 }); }
}

// Compare. Picks are kept when the search or filters change, so companies from different searches can be compared.
const MOST = 3;
let picks = [];

function drawPicks(text = [, 'Pick 1 or 2 more to compare.', 'You can add 1 more.', 'Ready to compare.'][picks.length]) {
  $('picks').hidden = !picks.length;
  $('picks-text').innerHTML = `<b>${picks.length} picked.</b> ${text}`;
  $('picks-compare').disabled = picks.length < 2;
  for (const box of document.querySelectorAll('[data-pick]')) box.checked = picks.some((c) => c.number === box.dataset.pick);
  $('announce').textContent = picks.length ? $('picks-text').textContent : 'Nothing picked';
}

function pick(number, on) {
  if (on && picks.length === MOST) return drawPicks(`The limit is ${MOST}. Untick one to pick another.`);
  picks = on ? [...picks, index.rows.find((r) => r.company.number === number).company] : picks.filter((c) => c.number !== number);
  drawPicks();
}

function drawCompare() {
  const lines = DETAILS.map(([label, get]) => {
    const values = picks.map(get), differs = new Set(values).size > 1;
    return `<tr role="row"${differs ? ' class="differs"' : ''}><th role="rowheader" scope="row">${label} <span class="tell">${differs ? 'Different' : 'Same'}</span></th>${values.map((v) => `<td role="cell">${v}</td>`).join('')}</tr>`;
  }).join('');
  const remove = picks.map((c) => `<td role="cell"><button type="button" class="link" data-remove="${esc(c.number)}" aria-label="Remove ${esc(c.name)}, ${esc(c.number)}">Remove</button></td>`).join('');
  $('compare').innerHTML = `<div class="compare-head"><h2 id="compare-title">Compare ${companies(picks.length)}</h2><button type="button" class="x" id="compare-close" aria-label="Close"></button></div>
    <table role="table" style="--n: ${picks.length}">${lines}<tr role="row" class="remove"><td role="cell"></td>${remove}</tr></table>`;
}
function openCompare() { if (picks.length > 1) { drawCompare(); $('compare').showModal(); } }

$('output').addEventListener('change', (e) => { if (e.target.dataset.pick) pick(e.target.dataset.pick, e.target.checked); });
$('output').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.pick) { e.preventDefault(); openCompare(); } }); // saves tabbing past every row to the button. preventDefault, or the same key press would also press Close
$('picks-compare').addEventListener('click', openCompare);
$('picks-clear').addEventListener('click', () => { picks = []; drawPicks(); (document.querySelector('[data-pick]') ?? $('q')).focus({ preventScroll: true }); });
$('compare').addEventListener('click', (e) => {
  const number = e.target.dataset.remove;
  if (number) {
    pick(number, false);
    if (picks.length > 1) { drawCompare(); $('compare-close').focus(); } else { $('compare').close(); $('picks-clear').focus(); }
  } else if (e.target === $('compare') || e.target.id === 'compare-close') $('compare').close(); // the dialog itself is only hit outside its contents
});

async function copy(button) {
  let text = 'Copied';
  try { await navigator.clipboard.writeText(button.dataset.copy); } catch { text = 'Couldn’t copy. Select the number instead'; }
  button.textContent = text;
  $('announce').textContent = text;
  setTimeout(() => { button.textContent = 'Copy number'; }, 2000);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { copy: number, search: name, clear } = b.dataset;
  if (number) copy(b);
  else if (name) {
    const moving = onStart();
    if (b.classList.contains('chip')) clearFilters();
    $('q').value = name; update(); showResults(moving);
  }
  else if (clear) {
    clearFilters(clear);
    redraw();
    if (clear === 'all') $('bar').querySelector('summary').focus({ preventScroll: true }); // this button has just gone
  } else if ('close' in b.dataset) { const box = b.closest('details'); box.open = false; box.querySelector('summary').focus({ preventScroll: true }); }
  else if ('more' in b.dataset) {
    const seen = document.querySelectorAll('.row').length;
    limit = seen + PAGE; draw();
    document.querySelectorAll('.row > summary')[seen]?.focus({ preventScroll: true });
  } else if ('retry' in b.dataset) start();
});
// Emptying the box starts a new search, so the filters go too.
$('q').addEventListener('input', () => { if (!$('q').value) clearFilters(); update(); });
$('clear-q').addEventListener('click', () => { $('q').value = ''; clearFilters(); update(); $('q').focus(); });
$('form').addEventListener('submit', (e) => { e.preventDefault(); showResults(); });

// Each thing that can go wrong gets its own message, so a mistake in the CSV is never blamed on the internet.
async function start() {
  const retry = '<button type="button" class="link" data-retry>Try again</button>';
  const failed = (title, body, extra) => { setStart(false); $('output').innerHTML = message(title, [body], extra).html; };
  let res, text;
  try {
    res = await fetch('companies.csv');
    text = await res.text();
  } catch { return failed('The company list didn’t load', 'Check your internet connection and try again.', retry); }
  if (!res.ok) return failed('The company list isn’t available', `The website couldn’t send it (error ${res.status}). This isn’t your internet connection.`, retry);
  let list;
  try { list = parseCsv(text); } catch (err) { return failed('The company list has a mistake in it', `${esc(err.message)} This isn’t your internet connection. The search will work again once companies.csv is fixed.`); }

  index = buildIndex(list);
  setUpFilter('state', index.states);
  setUpFilter('status', index.statuses);
  $('bar').hidden = false;
  readLink();
  draw();
}
start();
