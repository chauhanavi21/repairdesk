/** Customers and parts: the two "things you keep" pages. */
import { state, owner, match } from '../state.js';
import { esc, money } from '../format.js';
import { icon } from '../components/icon.js';
import { pageHeading, panel, pill, callout, emptyState, badge } from '../components/primitives.js';
import { dataTable } from '../components/dataTable.js';
import { customerCard, deviceCell } from '../components/domain.js';

export function customersPage() {
  const customers = state.data.customers.filter((c) => match(c.name, c.email, c.phone));
  return (
    pageHeading({
      kicker: 'YOUR CUSTOMERS',
      title: 'Good service starts with people.',
      subtitle: 'Keep the details handy and the conversation personal.',
      action: 'new-customer',
      actionLabel: 'Add customer',
    }) +
    `<div class="card-grid">${customers
      .map((c) =>
        customerCard(
          c,
          state.data.jobs.filter((j) => j.customerId === c.id),
        ),
      )
      .join('')}</div>${customers.length ? '' : emptyState('Your next customer starts here', 'Add a customer or change the search.', 'people')}`
  );
}

export function partsPage() {
  const parts = state.data.parts.filter((p) => match(p.name, p.sku));
  const available = (p) => p.quantity - p.reserved;
  const low = (p) => available(p) <= p.threshold;
  const table = parts.length
    ? dataTable({
        caption: 'Parts catalog',
        rows: parts,
        columns: [
          {
            label: 'Part / SKU',
            primary: true,
            render: (p) => deviceCell({ glyph: 'box', title: p.name, subtitle: p.sku, action: 'part-history', id: p.id, size: 17 }),
          },
          { label: 'On hand', render: (p) => p.quantity },
          { label: 'Reserved', render: (p) => p.reserved },
          { label: 'Available', render: (p) => available(p) },
          { label: 'Unit price', className: 'mono', render: (p) => money(p.priceCents) },
          {
            label: 'Stock',
            render: (p) => `<span class="badge ${low(p) ? 'AWAITING_APPROVAL' : 'PAID'}">${low(p) ? 'Running low' : 'In stock'}</span>`,
          },
          {
            label: 'Action',
            className: 'cell-action',
            render: (p) =>
              owner()
                ? `<button class="btn small" data-action="restock" data-id="${p.id}">${icon('plus', 12)}Receive stock</button>`
                : 'View only',
          },
        ],
      })
    : emptyState('Start your parts catalog', 'Add the parts your workshop uses.', 'box');
  return (
    pageHeading({
      kicker: 'PARTS & STOCK',
      title: 'The right part, right on hand.',
      subtitle: 'Track the parts you have, the parts promised, and what needs ordering.',
      action: owner() ? 'new-part' : '',
      actionLabel: 'Add part',
    }) +
    panel({ title: 'Parts catalog', aside: pill(`${state.data.stats.lowStockParts} low stock`), body: table }) +
    callout(`${icon('box', 13)} Customer approval reserves a part. Starting the repair consumes it. Cancelling an approved repair releases its reservation. Select a part to inspect its stock history.`, 'space-top')
  );
}
