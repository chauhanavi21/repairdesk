/** Invoices, activity log, and settings. */
import { state, owner, match } from '../state.js';
import { esc, money, invoiceId } from '../format.js';
import { icon } from '../components/icon.js';
import { pageHeading, panel, statCard, statGrid, badge, emptyState, infoRow, callout } from '../components/primitives.js';
import { dataTable } from '../components/dataTable.js';
import { activityItem } from '../components/domain.js';

export const invoiceStatus = (i) =>
  i.paidCents === i.totalCents ? 'PAID' : i.paidCents ? 'PARTIAL' : 'UNPAID';

export function invoicesPage() {
  const all = state.data.invoices;
  const invoices = all.filter((i) => match(i.id, i.jobId, i.customerName, i.deviceModel));
  const sum = (f) => all.reduce((n, i) => n + f(i), 0);
  const table = invoices.length
    ? dataTable({
        caption: 'Invoices',
        rows: invoices,
        columns: [
          {
            label: 'Invoice',
            primary: true,
            render: (i) => `${invoiceId(i.id)}<small class="muted"> · WO-${i.jobId}</small>`,
          },
          {
            label: 'Customer / device',
            render: (i) => `<div class="device"><span><strong>${esc(i.customerName)}</strong><small>${esc(i.deviceModel)}</small></span></div>`,
          },
          { label: 'Total', className: 'mono', render: (i) => money(i.totalCents) },
          { label: 'Paid', className: 'mono', render: (i) => money(i.paidCents) },
          { label: 'Balance', className: 'mono', render: (i) => money(i.totalCents - i.paidCents) },
          { label: 'Status', render: (i) => badge(invoiceStatus(i)) },
          {
            label: 'Details',
            className: 'cell-action',
            render: (i) => `<button class="btn small" data-action="invoice" data-id="${i.id}">View invoice ${icon('arrow', 12)}</button>`,
          },
        ],
      })
    : emptyState('Invoices will arrive here', 'Finish a repair to issue its invoice.', 'receipt');
  return (
    pageHeading({
      kicker: 'BILLING & COLLECTION',
      title: 'A clear bill. A happy handover.',
      subtitle: 'Invoice snapshots, payment receipts, and a balance you can trust.',
    }) +
    statGrid(
      statCard('Total invoiced', money(sum((i) => i.totalCents)), 'Across all issued invoices', 'receipt'),
      statCard('Payments received', money(state.data.stats.collectedPaymentsCents), 'Recorded receipts · all time', 'money', 'green'),
      statCard('Outstanding balance', money(sum((i) => i.totalCents - i.paidCents)), 'Collect before device handover', 'clock', 'amber'),
      statCard('Settled invoices', all.filter((i) => i.totalCents === i.paidCents).length, 'Fully paid or no-charge repairs', 'check', 'lilac'),
    ) +
    panel({ body: table })
  );
}

export function activityPage() {
  const items = state.data.activity.filter((a) => match(a.actor, a.action, a.detail));
  return (
    pageHeading({
      kicker: 'WORKSHOP JOURNAL',
      title: 'The little details, kept together.',
      subtitle: 'The latest 50 changes across your shop, with an actor and a timestamp.',
    }) +
    `<section class="panel activity-full">${items.map(activityItem).join('') || emptyState('No matching entries', 'Try a different search.', 'activity')}</section>`
  );
}

export function settingsPage() {
  const u = state.user;
  return (
    pageHeading({
      kicker: 'SHOP SETTINGS',
      title: 'Your corner of the workshop.',
      subtitle: 'Your account, your colleagues, and the way this shop runs.',
      action: owner() ? 'new-account' : '',
      actionLabel: 'Add staff member',
    }) +
    `<div class="settings-grid"><section class="panel pad"><h2>Your account</h2>${infoRow('Name', esc(u.name))}${infoRow('Email', esc(u.email))}${infoRow('Access', badge(u.role))}${callout(owner() ? 'Owners manage parts, staff accounts, and payment receipts, as well as repairs.' : 'Technicians can intake devices, diagnose, prepare estimates, add notes, and progress approved repairs.')}<button class="btn" data-action="logout">${icon('logout', 13)}Sign out</button></section><section class="panel pad"><h2>At Circuit House</h2>${infoRow('Workspace', state.demo ? 'Fictional demo workshop' : 'Workshop')}${infoRow('Currency', 'USD · integer cents in storage')}${infoRow('Version', 'RepairDesk 1.0.0')}${infoRow('Data', `<a class="text-link" href="/api/reports/jobs.csv">Export work orders ${icon('download', 12)}</a>`)}${callout('Payment entries record money received outside this application. RepairDesk does not charge cards or send emails. Customer tracking links grant access to one repair; share them privately.')}${owner() ? '<button class="btn" data-action="staff-list">View staff accounts</button>' : ''}</section></div>`
  );
}
