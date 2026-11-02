/** Create/edit forms. Each function opens a formDialog; submission is handled by main.js. */
import { state, owner } from '../state.js';
import { money, pretty, cents } from '../format.js';
import { field } from '../components/field.js';
import { formDialog } from '../components/dialog.js';

const customerFields = (labels = {}) =>
  field('Full name', 'name', 'text', { full: true, maxlength: 100 }) +
  field(labels.email ?? 'Email address', 'email', 'email', { full: true, maxlength: 180 }) +
  field(labels.phone ?? 'Phone number', 'phone', 'tel', { full: true, maxlength: 30 });

export function newCustomer() {
  formDialog('Add a customer', 'The start of another good repair.', customerFields(), '/customers', 'POST', 'Add customer');
}

export function newPart() {
  if (!owner()) return;
  formDialog(
    'Add a part',
    'Set up a part and its opening stock.',
    field('Part name', 'name', 'text', { full: true, maxlength: 100 }) +
      field('SKU', 'sku', 'text', { maxlength: 40, help: 'Letters, digits, hyphens, or underscores.' }) +
      field('Selling price (USD)', 'priceCents', 'number', { money: true, value: '0.00', step: '.01', max: 100000 }) +
      field('Opening quantity', 'quantity', 'number', { value: 0 }) +
      field('Low stock threshold', 'threshold', 'number', { value: 3 }),
    '/parts',
    'POST',
    'Add part',
  );
}

export function newAccount() {
  if (!owner()) return;
  formDialog(
    'Add a staff member',
    'Create access to your workshop.',
    field('Name', 'name', 'text', { full: true, maxlength: 80 }) +
      field('Email', 'email', 'email', { full: true, maxlength: 180 }) +
      field('Password', 'password', 'password', { full: true, maxlength: 72, help: '12+ characters, no more than 72 UTF-8 bytes.' }) +
      field('Role', 'role', 'select', { full: true, items: ['TECHNICIAN', 'OWNER'] }),
    '/accounts',
    'POST',
    'Create account',
  );
}

export function newJob() {
  if (!state.data.customers.length)
    return formDialog('Add your first customer', 'A work order needs a customer.', customerFields(), '/customers', 'POST', 'Add customer');
  const date = new Date();
  date.setDate(date.getDate() + 3);
  formDialog(
    'New work order',
    'Give this device a clear path back to its owner.',
    field('Customer', 'customerId', 'select', { full: true, items: state.data.customers.map((c) => [c.id, c.name]) }) +
      field('Device type', 'deviceType', 'select', { items: ['LAPTOP', 'PHONE', 'TABLET', 'CONSOLE', 'OTHER'] }) +
      field('Priority', 'priority', 'select', { items: ['STANDARD', 'URGENT'] }) +
      field('Device model', 'deviceModel', 'text', { full: true, maxlength: 120 }) +
      field('Serial number', 'serialNumber', 'text', { optional: true, maxlength: 80 }) +
      field('Due date', 'dueDate', 'date', { value: date.toISOString().slice(0, 10) }) +
      field('Reported issue', 'issue', 'textarea', { full: true, maxlength: 1500 }) +
      field('Assigned technician', 'technicianId', 'select', { full: true, items: state.data.technicians.map((t) => [t.id, t.name]) }),
    '/jobs',
    'POST',
    'Create work order',
  );
}

export function newNote(id) {
  formDialog(
    'Internal workshop note',
    `WO-${id} · Visible to staff only.`,
    field('What did you find?', 'body', 'textarea', { full: true, maxlength: 1500 }),
    `/jobs/${id}/notes`,
    'POST',
    'Save note',
  );
}

export function restock(id) {
  const p = state.data.parts.find((p) => p.id === id);
  formDialog(
    'Receive parts',
    p.name,
    field('Quantity received', 'quantity', 'number', { min: 1, value: 1, full: true }) +
      field('Supplier receipt or reason', 'reason', 'text', { full: true, maxlength: 200 }),
    `/parts/${id}/restock`,
    'POST',
    'Receive stock',
  );
}

export function recordPayment(id) {
  const i = state.data.invoices.find((i) => i.id === id);
  const balance = ((i.totalCents - i.paidCents) / 100).toFixed(2);
  formDialog(
    'Record payment received',
    `INV-${id} · Record an external receipt; this does not charge a card.`,
    field('Amount received (USD)', 'amountCents', 'number', { money: true, step: '.01', min: '.01', max: balance, value: balance, full: true }) +
      field('Method', 'method', 'select', { full: true, items: ['CASH', 'CARD', 'BANK_TRANSFER'] }) +
      field('Receipt reference', 'reference', 'text', { full: true, maxlength: 120 }) +
      `<input type="hidden" name="requestKey" value="${crypto.randomUUID()}">`,
    `/invoices/${id}/payments`,
    'POST',
    'Record receipt',
  );
}

const STATUS_COPY = {
  CANCELLED: 'Cancel this repair and release any approved part reservation.',
  IN_REPAIR: 'Start the approved repair. Reserved parts will be consumed from stock.',
  READY: 'Confirm the repair passed your checks. An invoice snapshot will be issued.',
  COLLECTED: 'Confirm the customer has collected the device. Its invoice must be settled.',
};

export function changeStatus(id, status) {
  const title = pretty(
    status === 'CANCELLED' ? 'CANCEL_REPAIR' : status === 'COLLECTED' ? 'CONFIRM_COLLECTION' : 'UPDATE_REPAIR',
  );
  formDialog(
    title,
    `WO-${id} · This change is recorded in the activity log.`,
    `<input type="hidden" name="status" value="${status}"><p class="field full description">${STATUS_COPY[status] ?? 'Move this work order into diagnosis.'}</p>`,
    `/jobs/${id}/status`,
    'PATCH',
    'Confirm',
  );
}

export function estimateDecision(decision) {
  const p = state.portal;
  formDialog(
    decision === 'APPROVED' ? 'Approve this estimate?' : 'Decline this estimate?',
    `${p.deviceModel} · Revision ${p.quoteRevision}`,
    `<input type="hidden" name="revision" value="${p.quoteRevision}"><input type="hidden" name="decision" value="${decision}"><p class="field full description">${decision === 'APPROVED' ? `You authorize the repair described above for ${money(p.totalCents)}. The workshop will reserve the required parts.` : 'The workshop will return to diagnosis. Contact the shop to discuss the next step.'}</p>`,
    `/portal/${state.portalToken}/decision`,
    'POST',
    decision === 'APPROVED' ? 'Approve repair' : 'Decline estimate',
  );
}

export function estimateForm(id) {
  const j = state.data.jobs.find((j) => j.id === id);
  formDialog(
    'Prepare an estimate',
    `WO-${id} · A new version must be approved by the customer.`,
    field('Repair plan visible to customer', 'summary', 'textarea', { full: true, maxlength: 1500, value: j.quoteSummary }) +
      field('Labor charge (USD)', 'laborCents', 'number', { money: true, step: '.01', max: 100000, value: (j.laborCents / 100).toFixed(2) }) +
      field('Tax rate (%)', 'taxBasisPoints', 'number', { rate: true, step: '.01', max: 25, value: (j.taxBasisPoints / 100).toFixed(2) }) +
      field('Replacement part', 'partId', 'select', {
        full: true,
        optional: true,
        value: j.partId ?? '',
        items: [
          ['', 'No replacement part'],
          ...state.data.parts.map((p) => [p.id, `${p.name} · ${money(p.priceCents)} · ${p.quantity - p.reserved} available`]),
        ],
      }) +
      field('Part quantity', 'partQuantity', 'number', { min: 1, max: 10000, value: j.partQuantity || 1, full: true }) +
      '<div class="callout field full" id="quote-preview"></div>',
    `/jobs/${id}/estimate`,
    'POST',
    j.quoteRevision ? 'Send revised estimate' : 'Send estimate for approval',
  );
  previewQuote();
}

/** Live total shown while editing an estimate. Mirrors the server's half-up basis-point rounding. */
export function previewQuote() {
  const form = document.querySelector('#operation-form');
  if (!form?.dataset.endpoint.endsWith('/estimate')) return;
  const part = state.data.parts.find((p) => p.id === Number(form.elements.partId.value));
  form.elements.partQuantity.disabled = !part;
  const out = document.querySelector('#quote-preview');
  try {
    const labor = cents(form.elements.laborCents.value || 0),
      qty = part ? Number(form.elements.partQuantity.value) : 0,
      subtotal = labor + (part?.priceCents || 0) * qty,
      tax = Math.floor((subtotal * cents(form.elements.taxBasisPoints.value || 0) + 5000) / 10000);
    out.textContent = `Estimate total: ${money(subtotal + tax)} · Parts are reserved only after customer approval. Sending an estimate creates a new revision.`;
  } catch {
    out.textContent = 'Enter valid amounts to preview the estimate.';
  }
}
