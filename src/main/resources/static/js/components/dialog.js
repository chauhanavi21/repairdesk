import { dialog } from '../state.js';
import { esc } from '../format.js';
import { icon } from './icon.js';

export function openDialog(title, subtitle, body, footer = '') {
  dialog.innerHTML = `<div class="dialog-header"><div><h2 id="dialog-title">${esc(title)}</h2><p>${esc(subtitle)}</p></div><button class="icon-btn" data-action="close-dialog" aria-label="Close dialog">${icon('close', 15)}</button></div><div class="dialog-body">${body}</div>${footer ? `<div class="dialog-footer">${footer}</div>` : ''}`;
  if (!dialog.open) dialog.showModal();
}

/** A dialog wrapping a form that submits to `endpoint`. Submission is handled in main.js. */
export function formDialog(title, subtitle, body, endpoint, method = 'POST', button = 'Save changes') {
  openDialog(
    title,
    subtitle,
    `<form id="operation-form" data-endpoint="${endpoint}" data-method="${method}"><div class="form-error" role="alert"></div><div class="form-grid">${body}</div></form>`,
    `<button class="btn" data-action="close-dialog">Go back</button><button class="btn primary" type="submit" form="operation-form">${esc(button)}</button>`,
  );
}
