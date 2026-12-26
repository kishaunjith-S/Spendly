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
