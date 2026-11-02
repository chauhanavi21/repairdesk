import { esc, pretty } from '../format.js';

/**
 * Form field. type: text | email | tel | date | password | number | select | textarea.
 * options: { full, optional, maxlength, min, max, step, value, items, help, money, rate }
 */
export function field(label, name, type = 'text', o = {}) {
  const id = 'f-' + name,
    attrs = `id="${id}" name="${name}" ${o.optional ? '' : 'required'} ${o.maxlength ? `maxlength="${o.maxlength}"` : ''} ${type === 'number' ? `min="${o.min ?? 0}" max="${o.max ?? 1000000}" step="${o.step ?? 1}" inputmode="decimal"` : ''} ${o.money ? 'data-money="true"' : ''} ${o.rate ? 'data-rate="true"' : ''}`;
  return `<div class="field${o.full ? ' full' : ''}"><label for="${id}">${label}</label>${
    type === 'select'
      ? `<select ${attrs}>${o.items
          .map((x) => {
            const [v, l] = Array.isArray(x) ? x : [x, pretty(x)];
            return `<option value="${esc(v)}" ${String(v) === String(o.value ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
          })
          .join('')}</select>`
      : type === 'textarea'
        ? `<textarea ${attrs}>${esc(o.value ?? '')}</textarea>`
        : `<input ${attrs} type="${type}" value="${esc(o.value ?? '')}" ${type === 'password' ? 'minlength="12" autocomplete="new-password"' : ''}>`
  }${o.help ? `<small>${esc(o.help)}</small>` : ''}</div>`;
}
