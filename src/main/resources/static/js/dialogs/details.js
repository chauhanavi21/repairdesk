/** Read-only detail dialogs: work order, invoice, stock history, staff list. */
import { state, owner } from '../state.js';
import { esc, money, pretty, due, workOrderId, invoiceId } from '../format.js';
import { icon } from '../components/icon.js';
import { openDialog } from '../components/dialog.js';
import { badge, brand, emptyState, infoRow, moneyLines } from '../components/primitives.js';
import { note } from '../components/domain.js';
import { invoiceStatus } from '../views/billing.js';
import { ago } from '../format.js';

const NEXT_STATUS = {
  INTAKE: ['DIAGNOSING', 'Start diagnosis'],
  APPROVED: ['IN_REPAIR', 'Start repair'],
  IN_REPAIR: ['READY', 'Ready for pickup'],
  READY: ['COLLECTED', 'Collect device'],
};
const CAN_ESTIMATE = ['INTAKE', 'DIAGNOSING', 'AWAITING_APPROVAL'];
const CAN_CANCEL = [...CAN_ESTIMATE, 'APPROVED'];

export function jobDetail(id) {
  const j = state.data.jobs.find((j) => j.id === id);
  if (!j) return;
  const next = NEXT_STATUS[j.status],
    invoice = state.data.invoices.find((i) => i.jobId === j.id),
    url = location.origin + '/#track/' + j.portalToken,
    notes = state.data.notes.filter((n) => n.jobId === id);
  openDialog(
    j.deviceModel,
    `${workOrderId(j.id)} · ${j.customerName}`,
    `<div class="tabs">${badge(j.status)}${badge(j.priority)}</div><p class="description">${esc(j.issue)}</p><div class="detail-grid">${infoRow('Technician', esc(j.technicianName))}${infoRow('Due', due(j.dueDate))}${infoRow('Serial', esc(j.serialNumber) || 'Not recorded')}${infoRow('Intake', new Date(j.createdAt).toLocaleDateString())}</div><h3 class="detail-title">${icon('link', 14)}Customer tracking</h3><div class="callout"><a class="portal-link" href="#track/${j.portalToken}">${esc(url)}</a><div><button class="text-link" data-action="copy-link" data-id="${j.id}">Copy private tracking link ${icon('link', 11)}</button></div></div>${
      j.quoteRevision
        ? `<h3 class="detail-title">${icon('receipt', 14)}Estimate · revision ${j.quoteRevision} · ${pretty(j.approval === 'NONE' ? 'AWAITING_APPROVAL' : j.approval)}</h3><p class="description">${esc(j.quoteSummary)}</p>${moneyLines(j)}`
        : ''
    }${invoice ? `<button class="btn small" data-action="invoice" data-id="${invoice.id}">${icon('receipt', 12)}View invoice · ${money(invoice.totalCents - invoice.paidCents)} outstanding</button>` : ''}<h3 class="detail-title">${icon('note', 14)}Internal workshop notes</h3>${
      notes.map(note).join('') || '<p class="description">No notes yet. These are visible only to shop staff.</p>'
    }`,
    `<button class="btn" data-action="new-note" data-id="${id}">Add note</button>${CAN_ESTIMATE.includes(j.status) ? `<button class="btn" data-action="estimate" data-id="${id}">${j.quoteRevision ? 'Revise estimate' : 'Prepare estimate'}</button>` : ''}${CAN_CANCEL.includes(j.status) ? `<button class="btn danger" data-action="status" data-id="${id}" data-status="CANCELLED">Cancel repair</button>` : ''}${next ? `<button class="btn primary" data-action="status" data-id="${id}" data-status="${next[0]}">${next[1]} ${icon('arrow', 12)}</button>` : ''}`,
  );
}

export function invoiceDetail(id) {
  const i = state.data.invoices.find((i) => i.id === id);
  if (!i) return;
  const payments = state.data.payments.filter((p) => p.invoiceId === id);
  openDialog(
    `Invoice ${invoiceId(i.id)}`,
    `WO-${i.jobId} · ${pretty(invoiceStatus(i))}`,
    `<div class="invoice-document"><div class="invoice-heading"><div>${brand()}<p>Circuit House · Independent repair studio</p></div><div><h3>INVOICE</h3><p>${invoiceId(i.id)} · ${new Date(i.createdAt).toLocaleDateString()}</p></div></div><div class="invoice-bill">BILL TO<br><strong>${esc(i.customerName)}</strong><br>${esc(i.customerEmail)}<br>Device: ${esc(i.deviceModel)} · Work order ${i.jobId}</div>${moneyLines(i, 'Invoice total')}${infoRow('Payments received', money(i.paidCents))}${infoRow('Balance due', money(i.totalCents - i.paidCents))}${
      payments.length
        ? `<div class="receipt-list"><strong>PAYMENT RECEIPTS</strong>${payments.map((p) => `<div>${new Date(p.createdAt).toLocaleDateString()} · ${pretty(p.method)} · ${money(p.amountCents)} · ${esc(p.reference)}</div>`).join('')}</div>`
        : ''
    }<p class="description">Thank you for giving your device another chapter. Payment receipts record funds received outside RepairDesk.</p></div>`,
    `<button class="btn" data-action="close-dialog">Close</button><button class="btn" data-action="print">${icon('print', 13)}Print invoice</button>${owner() && i.paidCents < i.totalCents ? `<button class="btn primary" data-action="payment" data-id="${i.id}">${icon('money', 13)}Record payment</button>` : ''}`,
  );
}

export function partHistory(id) {
  const p = state.data.parts.find((p) => p.id === id);
  const sign = (n) => (n >= 0 ? '+' : '') + n;
  openDialog(
    p.name,
    `${p.sku} · Last 100 stock movements across the shop.`,
    state.data.movements
      .filter((m) => m.partId === id)
      .map(
        (m) =>
          `<div class="note"><p>${esc(m.reason)}${m.jobId ? ` · WO-${m.jobId}` : ''}</p><small>On hand ${sign(m.quantityDelta)} · Reserved ${sign(m.reservedDelta)} · ${ago(m.createdAt)} · ${esc(m.actor)}</small></div>`,
      )
      .join('') || emptyState('No stock history', 'Stock receipts and repair usage appear here.', 'box'),
    '<button class="btn" data-action="close-dialog">Close</button>',
  );
}

export function staffList(accounts) {
  openDialog(
    'Your workshop team',
    'Owners manage the business; technicians handle repairs.',
    accounts
      .map((a) => `<div class="info-row"><span>${esc(a.name)}<br><small>${esc(a.email)}</small></span>${badge(a.role)}</div>`)
      .join(''),
    '<button class="btn" data-action="close-dialog">Close</button>',
  );
}
