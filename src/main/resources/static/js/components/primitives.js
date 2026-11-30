/**
 * Small, stateless building blocks. Each takes plain values and returns an HTML string.
 * All user-supplied text is escaped here, so callers pass raw values.
 */
import { esc, pretty, money } from '../format.js';
import { icon } from './icon.js';

export const badge = (value) => `<span class="badge ${esc(value)}">${pretty(value)}</span>`;

export const pill = (text, glyph = '') =>
  `<span class="pill">${glyph ? icon(glyph, 11) : ''}${text}</span>`;

export const brand = () => '<span class="wordmark">repair<span>desk</span><b>↗</b></span>';

export const avatar = (initialsText) => `<div class="avatar">${esc(initialsText)}</div>`;

export const emptyState = (title, description, glyph = 'tool') =>
  `<div class="empty">${icon(glyph, 27)}<strong>${esc(title)}</strong>${esc(description)}</div>`;

export const callout = (html, extraClass = '') => `<p class="callout ${extraClass}">${html}</p>`;

export const infoRow = (label, value) =>
  `<div class="info-row"><span>${label}</span><span>${value}</span></div>`;

/**
 * button({label, action, id, variant, glyph, size, attrs})
 * variant: '' | 'primary' | 'danger' | 'ghost'.  size: '' | 'small'.
 */
export function button({ label, action, id, variant = '', size = '', glyph, glyphSize = 14, data = {}, attrs = '' }) {
  const dataAttrs = Object.entries({ action, id, ...data })
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `data-${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${esc(v)}"`)
    .join(' ');
  const cls = ['btn', variant, size].filter(Boolean).join(' ');
  return `<button class="${cls}" ${dataAttrs} ${attrs}>${glyph ? icon(glyph, glyphSize) : ''}${label}</button>`;
}

export const iconButton = (glyph, label, action, id) =>
  `<button class="icon-btn" data-action="${action}" ${id !== undefined ? `data-id="${id}"` : ''} aria-label="${esc(label)}" title="${esc(label)}">${icon(glyph, 15)}</button>`;

export const textLink = (label, href, glyph = 'arrow') =>
  `<a class="text-link" href="${href}">${label} ${icon(glyph, 12)}</a>`;

/** Stat tile used in dashboard rows. */
export const statCard = (label, value, foot, glyph, color = '') =>
  `<article class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon ${color}">${icon(glyph, 16)}</span></div><div class="stat-value mono">${value}</div><p class="stat-foot">${foot}</p></article>`;

export const statGrid = (...cards) =>
  `<section class="stats" aria-label="Statistics">${cards.join('')}</section>`;

/** Titled card with an optional right-hand slot in the header. */
export const panel = ({ title = '', subtitle = '', aside = '', body = '', footer = '', extraClass = '' }) =>
  `<section class="panel ${extraClass}">${title || aside ? `<div class="panel-header"><div>${title ? `<h2>${title}</h2>` : ''}${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>${aside}</div>` : ''}${body}${footer}</section>`;

export const tabs = (items, current, action = 'filter') =>
  `<div class="tabs" role="tablist">${items
    .map(
      ([value, label]) =>
        `<button class="tab ${current === value ? 'active' : ''}" role="tab" aria-selected="${current === value}" data-action="${action}" data-value="${value}">${label}</button>`,
    )
    .join('')}</div>`;

export function pageHeading({ kicker, title, subtitle, action = '', actionLabel = '' }) {
  const date = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const cta = action
    ? `<button class="btn primary" data-action="${action}" aria-label="${esc(actionLabel)}" title="${esc(actionLabel)}">${icon('plus', 14)}<span class="btn-label">${esc(actionLabel)}</span></button>`
    : '';
  return `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="heading-actions"><span class="date">${icon('calendar', 13)}${date}</span>${cta}</div></div>`;
}

/** Price lines used by estimates and invoices. */
export function moneyLines(j, totalLabel = 'Total estimate') {
  const parts = j.parts.map(({ name, quantity, unitCents }) => {
    const unit = quantity > 1 ? ` <small class="muted">(${money(unitCents)} each)</small>` : '';
    return infoRow(`${esc(name)} × ${quantity}${unit}`, money(unitCents * quantity));
  }).join('');
  return `<div class="money-lines">${infoRow('Labor & service', money(j.laborCents))}${parts}${infoRow('Tax', money(j.taxCents))}${infoRow(esc(totalLabel), money(j.totalCents))}</div>`;
}
