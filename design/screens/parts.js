// Small helpers shared by the mockup pages.

const PATHS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 8l8 6 8-6"/>',
  home: '<path d="M4 11l8-7 8 7v9H4z"/>',
  history: '<path d="M5 6h14M5 12h14M5 18h9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  budgets: '<circle cx="12" cy="12" r="8"/><path d="M12 4v8l6 5"/>',
  insights: '<path d="M5 19v-6M12 19V5M19 19v-9"/>',
  food: '<path d="M7 4v7a2 2 0 0 0 4 0V4M9 13v7M16 20V4c-2 1-3 4-3 8h3"/>',
  transport: '<rect x="5" y="4" width="14" height="13" rx="3"/><path d="M5 11h14M8 17v3M16 17v3"/>',
  groceries: '<path d="M3 5h3l2 10h10l2-7H7"/><circle cx="9" cy="19" r="1"/><circle cx="17" cy="19" r="1"/>',
  shopping: '<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>',
  more: '<circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  work: '<rect x="4" y="8" width="16" height="11" rx="2"/><path d="M9 8V5h6v3"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  swap: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>',
  bank: '<rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 10h8M8 14h5"/>',
  cash: '<rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.5" r="2.5"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18"/>',
  wallet: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  fuel: '<path d="M5 20V5h9v15M4 20h11M5 11h9M14 9l4 3v5a1.5 1.5 0 0 0 3 0v-7"/>',
  bills: '<path d="M13 3L6 13h5l-1 8 8-11h-6z"/>',
  book: '<path d="M5 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5zM19 5h-4a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h4z"/>',
  heart: '<path d="M12 20C5 15 3 11 5 7c2-3 6-2 7 1 1-3 5-4 7-1 2 4 0 8-7 13z"/>',
  gift: '<path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C9 7 7 3 10 3c2 0 2 4 2 4s0-4 2-4c3 0 1 4-2 4"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>',
  alert: '<path d="M12 4l9 16H3zM12 10v4M12 17v.01"/>',
};

export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;

export const status = '<div class="status" aria-hidden="true"><span>9:41</span><span>82%</span></div>';

export const back = `<button class="back" aria-label="Back">${icon('back')}</button>`;

let phones = 0;
/** A phone with a caption. Theme is 'light' or 'dark'. */
export function phone(title, note, body, theme = 'light') {
  // The same screen can be drawn twice, in light and dark. Giving each phone its own ids
  // keeps every label joined to its own input instead of the first copy's.
  const own = `p${(phones += 1)}-`;
  const unique = body.replace(/(\s(?:id|for|aria-describedby|aria-labelledby|data-reveal)=")([^"]+)"/g,
    (match, start, ids) => `${start}${ids.split(' ').map((id) => own + id).join(' ')}"`);
  return `<figure><div class="phone" data-theme="${theme}">${unique}</div><figcaption><b>${title}</b>${note}</figcaption></figure>`;
}

/** The standard screen: status bar, then padded content. */
export const screen = (body) => `${status}<div class="screen">${body}</div>`;

let count = 0;
/** A labelled input. Options: value, type, help, error, autocomplete, inputmode, placeholder. */
export function field(label, { value = '', type = 'text', help = '', error = '', ...rest } = {}) {
  const id = `field-${(count += 1)}`;
  const note = error || help;
  const extra = Object.entries(rest).map(([key, text]) => ` ${key}="${text}"`).join('');
  const input = `<input id="${id}" type="${type}" value="${value}"${extra}${error ? ' aria-invalid="true"' : ''}${note ? ` aria-describedby="${id}-note"` : ''}>`;
  const control = type === 'password'
    ? `<span class="field-reveal">${input}<button type="button" data-reveal="${id}" aria-label="Show password">Show</button></span>`
    : input;
  return `<div class="field ${error ? 'field-error' : ''}"><label for="${id}">${label}</label>${control}${note ? `<span class="field-help" id="${id}-note">${note}</span>` : ''}</div>`;
}

/** Looks like an input but opens a list of options. */
export function picker(label, value) {
  const id = `field-${(count += 1)}`;
  return `<div class="field"><label id="${id}">${label}</label><button type="button" class="picker" aria-labelledby="${id} ${id}-value"><span id="${id}-value">${value}</span>${icon('down')}</button></div>`;
}

/** A tappable row with an optional icon, note and value. */
export const listRow = (title, { image = '', note = '', value = '', arrow = true } = {}) =>
  `<button type="button" class="list-row">${image ? `<span class="tx-icon">${icon(image)}</span>` : ''}<span>${title}${note ? `<small>${note}</small>` : ''}</span>${value ? `<span class="list-value">${value}</span>` : ''}${arrow ? icon('next') : ''}</button>`;

export const chips = (options, selected = 0) =>
  `<div class="chips">${options.map((name, index) => `<button type="button" class="chip" aria-pressed="${index === selected}">${name}</button>`).join('')}</div>`;

export const segmented = (label, options, selected = 0) =>
  `<div class="segmented" role="group" aria-label="${label}">${options.map((name, index) => `<button type="button" aria-pressed="${index === selected}">${name}</button>`).join('')}</div>`;

export const notice = (text) => `<div class="banner">${icon('info')}<span>${text}</span></div>`;

export const tabs = (current) =>
  `<nav class="tabs" aria-label="Main">${[['home', 'Home'], ['history', 'History'], ['plus', 'Add'], ['budgets', 'Budgets'], ['insights', 'Insights']]
    .map(([name, label]) => name === 'plus'
      ? `<a class="add" href="#" aria-label="Add">${icon(name)}</a>`
      : `<a href="#"${name === current ? ' aria-current="page"' : ''}>${icon(name)}${label}</a>`)
    .join('')}</nav>`;

export const tx = (image, name, note, amount, kind = '', noteIcon = '') =>
  `<button type="button" class="tx ${kind}"><span class="tx-icon">${icon(image)}</span><span class="tx-text"><span class="tx-name">${name}</span><span class="tx-note">${noteIcon ? icon(noteIcon) : ''}${note}</span></span><span class="tx-amount">${amount}</span></button>`;

/** Horizontal bars. Rows are [name, size from 0 to 100, amount]. */
export const bars = (rows) =>
  `<div class="bars">${rows.map(([name, size, amount]) => `<span>${name}</span><i style="--size:${size}%"></i><b>${amount}</b>`).join('')}</div>`;

export const SPENDING = [['Rent', 100, '₹9,000'], ['Food', 61, '₹5,500'], ['Shopping', 34, '₹3,050'], ['Transport', 30, '₹2,680'], ['Bills', 14, '₹1,250']];

const RECENT = tx('food', 'Lunch', 'Today, UPI', '₹250') + tx('transport', 'Metro', 'Today, UPI', '₹40');

const PACE = `<div class="hero-line"><span>Spent ₹21,480</span><span class="hero-label">of ₹35,000</span></div><div class="hero-track"><i style="--used:61%"></i><b style="--today:58%"></b></div><div class="hero-line"><span class="hero-label">18 Dec, 58% of the month</span><span>₹13,520 left</span></div>`;

/** Phone Home screen. Pass different parts to show other states. */
export const home = ({ balance = '₹84,250', pace = PACE, spending = SPENDING, recent = RECENT, top = '', body } = {}) =>
  `<div style="background:var(--color-hero);color:var(--color-on-hero)">${status}</div>
  <div class="hero"><div class="hero-line" style="flex-wrap:nowrap"><div><div class="hero-label">Total balance</div><div class="hero-balance">${balance}</div></div><button type="button" class="icon-button" aria-label="Profile and settings">${icon('person')}</button></div><div style="margin-top:14px">${pace}</div></div>
  <div class="screen" style="padding-top:16px">${top}${body ?? `<div><b class="home-title">Where it went</b>${bars(spending)}</div><div><b class="home-title" style="margin-bottom:0">Recent</b>${recent}</div>`}</div>${tabs('home')}`;

/** Phone quick add screen. */
export const quickAdd = () =>
  `${status}<div class="screen" style="gap:12px;padding-bottom:12px"><div class="topbar"><button type="button" class="link">Cancel</button>${segmented('Type', ['Expense', 'Income'])}<button type="button" class="link">More</button></div>
  <div class="amount">₹250</div><div class="chips" style="justify-content:center"><button type="button" class="chip">Savings account</button><button type="button" class="chip">Today</button></div>
  <p class="muted" style="text-align:center">Tap a category to save</p><div class="cats quick-cats">${[['food', 'Food'], ['transport', 'Transport'], ['groceries', 'Groceries'], ['shopping', 'Shopping'], ['fuel', 'Fuel'], ['bills', 'Bills'], ['home', 'Rent'], ['more', 'More']].map(([name, label], index) => `<button type="button" class="cat ${index ? '' : 'is-pressed'}">${icon(name)}${label}</button>`).join('')}</div>
  <div class="keys">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((key) => `<button type="button">${key}</button>`).join('')}<button type="button" aria-label="Delete last digit">⌫</button></div></div>`;

document.addEventListener('click', (event) => {
  if (event.target.closest('a[href="#"]')) event.preventDefault();

  const reveal = event.target.closest('[data-reveal]');
  if (reveal) {
    const input = document.getElementById(reveal.dataset.reveal);
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    reveal.textContent = show ? 'Hide' : 'Show';
    reveal.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  }
});
