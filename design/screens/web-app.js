// A clickable version of the web app design. It calculates totals in the browser only because
// it has no backend; the real web app will ask the backend for them.

import { formatRupees } from '../src/money.js';
import { bars, chips, icon, tabs, tx } from './parts.js';
import { accounts, balances, budgets, images, months, netWorth, spentBy, spentTotal, transactions } from './sample-data.js';

const TODAY = 18;
const LAST_DAY = 31;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

let items = [...transactions];
const filter = { text: '', category: '', account: '', type: 'All' };

const $ = (id) => document.getElementById(id);
const asText = (paise) => `${paise < 0 ? '-' : ''}${Math.trunc(Math.abs(paise) / 100)}.${String(Math.abs(paise) % 100).padStart(2, '0')}`;
const money = (paise, options) => formatRupees(asText(paise), options);
const percent = (part, whole) => Math.round((part / whole) * 100);
const dayName = (day) => (day === TODAY ? 'Today' : `${DAYS[new Date(2026, 11, day).getDay()]} ${day} Dec`);
const amountOf = (item) => (item.type === 'income' ? money(item.amount, { showPlus: true }) : money(item.amount));
const imageOf = (item) => (item.type === 'transfer' ? 'swap' : images[item.category]);
const row = (item, note) => tx(imageOf(item), item.name, note, amountOf(item), item.type === 'expense' ? '' : `tx-${item.type}`);
const accountOf = (item) => (item.type === 'transfer' ? `${item.account} to ${item.to}` : item.account);

/** What's left of a budget, in words. */
const leftOver = (spent, limit) => (spent > limit ? `${money(spent - limit)} over` : spent === limit ? 'Fully used' : `${money(limit - spent)} left`);

function home() {
  const spent = spentTotal(items);
  const totals = Object.entries(spentBy(items)).sort((a, b) => b[1] - a[1]);
  return `<div class="head"><h1>Home</h1></div>
    <section class="hero panel"><div><div class="hero-label">Total balance</div><a class="hero-balance panel-link" href="#accounts">${money(netWorth(items))}</a></div>
      <div class="panel-pace"><div class="hero-line"><span>Spent ${money(spent)}</span><span class="hero-label">of ${money(budgets.total)}</span></div>
      <div class="hero-track"><i style="--used:${Math.min(100, percent(spent, budgets.total))}%"></i><b style="--today:${percent(TODAY, LAST_DAY)}%"></b></div>
      <div class="hero-line"><span class="hero-label">18 Dec, ${percent(TODAY, LAST_DAY)}% of the month</span><span>${leftOver(spent, budgets.total)}</span></div></div></section>
    <div class="two"><section><h2>Where it went</h2>${bars(totals.map(([name, amount]) => [name, percent(amount, totals[0][1]), money(amount)]))}</section>
      <section><div class="head" style="margin:0"><h2 style="margin:0">Recent</h2><a class="link" href="#history" style="display:grid;align-items:center">See all</a></div>${items.slice(0, 5).map((item) => row(item, `${dayName(item.day)}, ${accountOf(item)}`)).join('')}</section></div>`;
}

const options = (all, names) => `<option value="">${all}</option>${names.map((name) => `<option>${name}</option>`).join('')}`;

const TYPES = { All: '', Expenses: 'expense', Income: 'income', Transfers: 'transfer' };

function history() {
  return `<div class="head"><h1>History</h1><span class="muted">December 2026</span></div>
    <div class="filters"><div class="field"><label for="search">Search</label><input id="search" type="search" placeholder="Name"></div>
      <div class="field"><label for="category">Category</label><select id="category">${options('All categories', Object.keys(budgets.categories))}</select></div>
      <div class="field"><label for="by-account">Account</label><select id="by-account">${options('All accounts', Object.keys(accounts))}</select></div>
      <div id="types" role="group" aria-label="Type">${chips(Object.keys(TYPES), Object.keys(TYPES).indexOf(filter.type))}</div></div>
    <div id="results" aria-live="polite"></div>`;
}

function showResults() {
  const found = items.filter((item) =>
    item.name.toLowerCase().includes(filter.text.trim().toLowerCase())
    && (!filter.category || item.category === filter.category)
    && (!filter.account || item.account === filter.account || item.to === filter.account)
    && (!TYPES[filter.type] || item.type === TYPES[filter.type]));

  if (!found.length) {
    $('results').innerHTML = `<div class="empty"><h3>No matches</h3><p>Nothing in December fits these filters.</p><button type="button" class="btn btn-quiet" id="clear">Clear filters</button></div>`;
    $('clear').addEventListener('click', () => { Object.assign(filter, { text: '', category: '', account: '', type: 'All' }); render(); });
    return;
  }
  $('results').innerHTML = `<p class="muted">${found.length} ${found.length === 1 ? 'transaction' : 'transactions'}${spentTotal(found) ? `, ${money(spentTotal(found))} spent` : ''}</p>
    <table><thead><tr><th scope="col">Date</th><th scope="col">Name</th><th scope="col">Category</th><th scope="col">Account</th><th scope="col">Amount</th></tr></thead>
    <tbody>${found.map((item) => `<tr><td>${dayName(item.day)}</td><td><b>${item.name}</b></td><td>${item.category ?? 'Transfer'}</td><td>${accountOf(item)}</td><td class="${item.type}">${amountOf(item)}</td></tr>`).join('')}</tbody></table>
    <div class="rows">${found.map((item) => row(item, `${dayName(item.day)}, ${accountOf(item)}`)).join('')}</div>`;
}

function budgetPage() {
  const spent = spentTotal(items);
  const totals = spentBy(items);
  const left = budgets.total - spent;
  const daily = Math.floor(left / (LAST_DAY - TODAY + 1) / 100) * 100;
  return `<div class="head"><h1>December budget</h1><button type="button" class="btn btn-quiet" data-later>Edit budgets</button></div>
    <div class="two" style="margin:0"><section><div class="big-figure">${money(Math.abs(left))}</div><p class="muted" style="margin-top:0">${left < 0 ? 'over' : 'left of'} ${money(budgets.total)}</p>
      ${left > 0 ? `<p>You can spend about <b>${money(daily)} a day</b> until 31 December.</p>` : ''}</section>
    <section>${Object.entries(budgets.categories).map(([name, limit]) => { const used = totals[name] ?? 0; return `<div class="budget ${used > limit ? 'budget-over' : ''}"><div class="budget-head"><b>${name}</b><span>${money(used)} of ${money(limit)}</span></div><div class="budget-track"><i style="--used:${Math.min(100, percent(used, limit))}%"></i></div><span class="budget-note">${leftOver(used, limit)}</span></div>`; }).join('')}</section></div>`;
}

function insights() {
  const spent = spentTotal(items);
  const income = items.filter((item) => item.type === 'income').reduce((total, item) => total + item.amount, 0);
  const food = spentBy(items).Food;
  const foodBefore = 466000; // 1 to 18 November
  const history = [...months.slice(0, -1), ['Dec', spent]];
  const largest = items.filter((item) => item.type === 'expense').reduce((a, b) => (b.amount > a.amount ? b : a));
  const highest = Math.max(...history.map(([, amount]) => amount));
  const shopping = spentBy(items).Shopping - budgets.categories.Shopping;
  return `<div class="head"><h1>Insights</h1><span class="muted">1 to 18 December</span></div>
    <dl class="stats"><div><dt>Income</dt><dd>${money(income)}</dd></div><div><dt>Spent</dt><dd>${money(spent)}</dd></div><div><dt>Saved so far</dt><dd>${percent(income - spent, income)}%</dd></div></dl>
    <div class="two"><section><h2>Monthly spending</h2><div class="columns" role="img" aria-label="${history.map(([name, amount]) => `${name} ${money(amount)}`).join(', ')}">${history.map(([name, amount]) => `<div class="${name === 'Dec' ? 'is-current' : ''}">${(amount / 100000).toFixed(1)}k<i style="--size:${Math.round((amount / highest) * 180)}px"></i>${name}</div>`).join('')}</div><p class="muted">December is only up to the 18th.</p></section>
    <section><h2>Worth knowing</h2><ul class="notes"><li><b>Food is up ${percent(food - foodBefore, foodBefore)}%.</b>${money(food)} by 18 December, compared with ${money(foodBefore)} by 18 November.</li>${shopping > 0 ? `<li><b>Shopping is over budget by ${money(shopping)}.</b>You’ve spent ${money(spentBy(items).Shopping)} of ${money(budgets.categories.Shopping)}.</li>` : ''}<li><b>Your largest expense was ${largest.name.toLowerCase()}.</b>${money(largest.amount)} on ${largest.day} December.</li></ul></section></div>`;
}

function accountPage() {
  const now = balances(items);
  return `<div class="head"><h1>Accounts</h1><button type="button" class="btn btn-quiet" data-later>Add account</button></div>
    <div class="two" style="margin:0"><section><div class="big-figure">${money(netWorth(items))}</div><p class="muted" style="margin-top:0">after ${money(Math.abs(now['Credit card']))} in card dues</p><button type="button" class="btn btn-primary" data-later>${icon('swap')}Move money</button><p class="muted">Moving money between your accounts, or paying your card bill, isn’t counted as spending.</p></section>
    <section>${Object.entries(now).map(([name, amount]) => tx(accounts[name].image, name, amount < 0 ? 'You owe this' : 'Available', money(amount))).join('')}</section></div>`;
}

const PAGES = { home, history, budgets: budgetPage, insights, accounts: accountPage };
const MENU = [['home', 'Home', 'home'], ['history', 'History', 'history'], ['budgets', 'Budgets', 'budgets'], ['insights', 'Insights', 'insights'], ['accounts', 'Accounts', 'bank']];

function render() {
  const page = PAGES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
  $('main').innerHTML = PAGES[page]();
  $('side-nav').innerHTML = MENU.map(([key, label, image]) => `<a href="#${key}"${key === page ? ' aria-current="page"' : ''}>${icon(image)}${label}</a>`).join('');
  // The shared phone tabs use placeholder links; here they go to real pages.
  $('tab-bar').innerHTML = tabs(page);
  for (const link of $('tab-bar').querySelectorAll('a')) {
    if (link.classList.contains('add')) link.outerHTML = `<button type="button" class="add" data-add aria-label="Add expense">${icon('plus')}</button>`;
    else link.href = `#${link.textContent.trim().toLowerCase()}`;
  }
  if (page !== 'history') return;
  $('search').value = filter.text;
  $('category').value = filter.category;
  $('by-account').value = filter.account;
  $('search').addEventListener('input', (event) => { filter.text = event.target.value; showResults(); });
  $('category').addEventListener('change', (event) => { filter.category = event.target.value; showResults(); });
  $('by-account').addEventListener('change', (event) => { filter.account = event.target.value; showResults(); });
  $('types').addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    filter.type = chip.textContent;
    for (const other of $('types').querySelectorAll('.chip')) other.setAttribute('aria-pressed', String(other === chip));
    showResults();
  });
  showResults();
}

let undo = null;
let timer;
function toast(message, onUndo = null) {
  undo = onUndo;
  $('toast').querySelector('span').textContent = message;
  $('toast').querySelector('button').hidden = !onUndo;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 6000);
}
$('toast').querySelector('button').addEventListener('click', () => { undo?.(); $('toast').hidden = true; });

const HELP = 'Then choose a category to save.';
function amountNote(message, wrong) {
  $('amount-note').textContent = message;
  $('amount').closest('.field').classList.toggle('field-error', wrong);
  $('amount').setAttribute('aria-invalid', String(wrong));
}

function save(category) {
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec($('amount').value.trim().replaceAll(',', ''));
  const paise = match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : 0;
  if (!paise) {
    amountNote('Enter an amount above ₹0, such as 250 or 99.50.', true);
    $('amount').focus();
    return;
  }
  const added = { type: 'expense', day: TODAY, name: category, category, account: $('account').value, amount: paise };
  items = [added, ...items];
  $('quick').close();
  render();
  toast(`${money(paise)} saved to ${category}`, () => { items = items.filter((item) => item !== added); render(); });
}

$('account').innerHTML = Object.keys(accounts).map((name) => `<option>${name}</option>`).join('');
$('cats').innerHTML = ['Food', 'Transport', 'Shopping', 'Bills', 'Rent'].map((name) => `<button type="button" class="cat" data-category="${name}">${icon(images[name])}${name}</button>`).join('');
$('amount').addEventListener('input', () => amountNote(HELP, false));

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-add]')) { $('amount').value = ''; amountNote(HELP, false); $('quick').showModal(); $('amount').focus(); }
  if (event.target.closest('[data-later]')) toast('This form is in the phone screens. It isn’t part of this preview.');
  const category = event.target.closest('[data-category]');
  if (category) save(category.dataset.category);
});
$('close').addEventListener('click', () => $('quick').close());
$('reset').addEventListener('click', () => { items = [...transactions]; render(); toast('Demo reset'); });
window.addEventListener('hashchange', () => { render(); $('main').focus(); scrollTo(0, 0); });
render();
