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

/** A phone with a caption. Theme is 'light' or 'dark'. */
export const phone = (title, note, body, theme = 'light') =>
  `<figure><div class="phone" data-theme="${theme}">${body}</div><figcaption><b>${title}</b>${note}</figcaption></figure>`;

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
