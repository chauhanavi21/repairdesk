/** Estimate editor and its live subtotal. */
import { state } from '../state.js';
import { cents, money } from '../format.js';
import { field } from '../components/field.js';
import { formDialog } from '../components/dialog.js';

const MAX_PARTS = 100;
const MAX_SUBTOTAL = 100_000_000;

function partOptions() {
  return [
    ['', 'Choose a part'],
    ...state.data.parts.map((part) => [
      part.id,
      `${part.name} · ${part.sku} · ${money(part.priceCents)} each · ${part.quantity - part.reserved} available`,
    ]),
  ];
}

function partRow(index, options, line) {
  return `<div class="estimate-part-row" data-estimate-part>${
    field('Part', 'estimate-part-' + index, 'select', { items: options, value: line?.partId })
  }${
    field('Quantity', 'estimate-quantity-' + index, 'number', { min: 1, max: 10000, value: line?.quantity ?? 1 })
  }<button class="btn small" type="button" data-action="estimate-remove-part" aria-label="Remove part">Remove</button></div>`;
}

function partControls(form) {
  return Array.from(form.querySelectorAll('[data-estimate-part]'), (row) => ({
    select: row.querySelector('select'),
    quantity: row.querySelector('input'),
  }));
}

export function estimateForm(id) {
  const job = state.data.jobs.find((item) => item.id === id);
  const options = partOptions();
  const rows = job.parts.map((line, index) => partRow(index, options, line)).join('');
  formDialog(
    'Prepare an estimate',
    `WO-${id} · A new version must be approved by the customer.`,
    field('Repair plan visible to customer', 'summary', 'textarea', { full: true, maxlength: 1500, value: job.quoteSummary }) +
      field('Labor charge (USD)', 'laborCents', 'number', { money: true, step: '.01', max: 100000, value: (job.laborCents / 100).toFixed(2) }) +
      field('Tax rate (%)', 'taxBasisPoints', 'number', { rate: true, step: '.01', max: 25, value: (job.taxBasisPoints / 100).toFixed(2) }) +
      `<fieldset class="field full estimate-parts"><legend>Replacement parts</legend><div id="estimate-parts" data-next-index="${job.parts.length}">${rows}</div><button class="btn small" type="button" data-action="estimate-add-part">Add part</button></fieldset>` +
      '<div class="callout field full" id="quote-preview" role="status"></div>',
    `/jobs/${id}/estimate`,
    'POST',
    job.quoteRevision ? 'Send revised estimate' : 'Send estimate for approval',
  );
  previewQuote();
}

export function addPart(button) {
  const list = button.form.querySelector('#estimate-parts');
  if (list.childElementCount >= MAX_PARTS) return;
  const index = Number(list.dataset.nextIndex);
  list.insertAdjacentHTML('beforeend', partRow(index, partOptions()));
  list.dataset.nextIndex = index + 1;
  previewQuote();
  list.lastElementChild.querySelector('select').focus();
}

export function removePart(button) {
  const row = button.closest('[data-estimate-part]');
  const neighbor = row.nextElementSibling ?? row.previousElementSibling;
  const focus = neighbor?.querySelector('select') ?? button.form.querySelector('[data-action="estimate-add-part"]');
  row.remove();
  previewQuote();
  focus.focus();
}

export function estimatePayload(form) {
  return {
    summary: form.elements.summary.value,
    laborCents: cents(form.elements.laborCents.value),
    taxBasisPoints: cents(form.elements.taxBasisPoints.value),
    parts: partControls(form).map(({ select, quantity }) => ({
      partId: Number(select.value),
      quantity: quantity.valueAsNumber,
    })),
  };
}

export function previewQuote() {
  const out = document.querySelector('#quote-preview');
  if (!out) return;
  const form = out.closest('form');
  const controls = partControls(form);
  form.querySelector('[data-action="estimate-add-part"]').disabled = controls.length >= MAX_PARTS || !state.data.parts.length;
  const catalog = new Map(state.data.parts.map((part) => [part.id, part]));
  const chosen = new Set();
  let partsSubtotal = 0;
  let issue = '';
  for (const { select, quantity } of controls) {
    const part = catalog.get(Number(select.value));
    const duplicate = part && chosen.has(part.id);
    select.setCustomValidity(duplicate ? 'Choose each part once and adjust its quantity.' : '');
    quantity.disabled = !part;
    if (!part) {
      issue ||= 'Choose a part for each row or remove unused rows.';
      continue;
    }
    chosen.add(part.id);
    if (duplicate) issue ||= 'Choose each part once and adjust its quantity.';
    if (!quantity.validity.valid) {
      issue ||= 'Enter a valid quantity for each part.';
      continue;
    }
    partsSubtotal += part.priceCents * quantity.valueAsNumber;
  }
  if (issue) {
    out.textContent = issue;
    return;
  }
  try {
    const subtotal = cents(form.elements.laborCents.value) + partsSubtotal;
    if (subtotal > MAX_SUBTOTAL) {
      out.textContent = 'The estimate exceeds the supported maximum.';
      return;
    }
    const tax = Math.floor((subtotal * cents(form.elements.taxBasisPoints.value) + 5000) / 10000);
    out.textContent = `Estimate total ${money(subtotal + tax)} · Parts are reserved after customer approval.`;
  } catch {
    out.textContent = 'Enter valid amounts to preview the estimate.';
  }
}
