/**
 * Components that know about RepairDesk records (jobs, customers, activity).
 * Used by more than one view, so they live here instead of inside a view.
 */
import { active } from '../state.js';
import { esc, money, pretty, due, ago, initials, workOrderId, today } from '../format.js';
import { icon, deviceIcon } from './icon.js';
import { badge, pill, emptyState } from './primitives.js';
import { dataTable } from './dataTable.js';

/** Icon + title + subtitle cell; the button opens the record. */
export const deviceCell = ({ glyph, title, subtitle, action, id, size = 19 }) =>
  `<button class="device device-button" data-action="${action}" data-id="${id}"><span class="device-symbol">${icon(glyph, size)}</span><span><strong>${esc(title)}</strong><small>${esc(subtitle)}</small></span></button>`;

export const jobSubtitle = (j) =>
  `${workOrderId(j.id)} · ${pretty(j.deviceType)}${j.priority === 'URGENT' ? ' · Urgent' : ''}`;

export const estimateText = (j, fallback = 'Not estimated') =>
  j.quoteRevision ? money(j.totalCents) : fallback;

export function jobTable(jobs) {
  if (!jobs.length)
    return emptyState('A clear workbench', 'Change your filters or create a work order.', 'tool');
  return dataTable({
    caption: 'Work orders',
    rows: jobs,
    columns: [
      {
        label: 'Device / work order',
        primary: true,
        render: (j) =>
          deviceCell({ glyph: deviceIcon(j), title: j.deviceModel, subtitle: jobSubtitle(j), action: 'job-detail', id: j.id }),
      },
      { label: 'Customer', render: (j) => esc(j.customerName) },
      { label: 'Status', render: (j) => badge(j.status) },
      {
        label: 'Due date',
        render: (j) => (j.dueDate < today() && active(j) ? badge('OVERDUE') : due(j.dueDate)),
      },
      { label: 'Estimate', className: 'mono', render: (j) => estimateText(j) },
      {
        label: 'Details',
        className: 'cell-action',
        render: (j) =>
          `<button class="icon-btn" data-action="job-detail" data-id="${j.id}" aria-label="View work order ${j.id}">${icon('arrow', 13)}</button>`,
      },
    ],
  });
}

/** Kanban card for the repair board. */
export const jobCard = (j) =>
  `<button class="job-card" data-action="job-detail" data-id="${j.id}"><span class="job-id"><span>${workOrderId(j.id)}</span>${j.priority === 'URGENT' ? badge('URGENT') : icon(deviceIcon(j), 14)}</span><h3>${esc(j.deviceModel)}</h3><p>${esc(j.customerName)}</p><div class="space-top">${badge(j.status)}</div><div class="job-card-bottom"><span>${due(j.dueDate)}</span><span>${estimateText(j, 'Estimate pending')}</span></div></button>`;

/** Compact row for the "ready for pickup" list. */
export const pickupRow = (j) =>
  `<button class="pickup device-button" data-action="job-detail" data-id="${j.id}"><span class="device-symbol">${icon(deviceIcon(j), 17)}</span><span><strong>${esc(j.deviceModel)}</strong><small>${esc(j.customerName)}</small></span><span class="price">${money(j.totalCents)}</span></button>`;

export function customerCard(c, jobs) {
  return `<article class="customer-card"><div class="customer-top"><div class="avatar">${esc(initials(c.name))}</div>${pill(`${jobs.filter(active).length} open`)}</div><h2>${esc(c.name)}</h2><p>${icon('mail', 12)} ${esc(c.email)}</p><p>${icon('phone', 12)} ${esc(c.phone)}</p><div class="customer-bottom"><span>${jobs.length} repairs in total</span><a href="#jobs?customer=${c.id}" class="text-link">View history ${icon('arrow', 11)}</a></div></article>`;
}

export function activityItem(a) {
  const glyph = a.action.includes('PAYMENT')
    ? 'money'
    : a.action.includes('ESTIMATE')
      ? 'receipt'
      : a.action.includes('PART')
        ? 'box'
        : 'tool';
  return `<div class="activity-item"><span class="activity-symbol">${icon(glyph, 13)}</span><div class="activity-copy"><p>${esc(a.detail)}</p><small>${ago(a.createdAt)} · ${esc(a.actor)}</small></div></div>`;
}

export const note = (n) =>
  `<div class="note"><p>${esc(n.body)}</p><small>${ago(n.createdAt)} · ${esc(n.author)}</small></div>`;
