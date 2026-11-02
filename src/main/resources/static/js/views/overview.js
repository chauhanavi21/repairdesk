import { state, active, match } from '../state.js';
import { money } from '../format.js';
import { icon } from '../components/icon.js';
import { pageHeading, statCard, statGrid, panel, pill, emptyState, textLink } from '../components/primitives.js';
import { jobTable, pickupRow, activityItem } from '../components/domain.js';

const PIPELINE = [
  ['INTAKE', 'Received'],
  ['DIAGNOSING', 'Diagnosing'],
  ['AWAITING_APPROVAL', 'Approval'],
  ['IN_REPAIR', 'On the bench'],
  ['READY', 'Ready to go'],
];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

function pipeline(open) {
  return `<div class="pipeline">${PIPELINE.map(([key, label]) => {
    const n = open.filter(
      (j) => j.status === key || (key === 'AWAITING_APPROVAL' && j.status === 'APPROVED'),
    ).length;
    return `<div class="pipeline-step"><p>${label}</p><strong>${n}</strong><progress class="progress" value="${n}" max="${Math.max(1, open.length)}" aria-label="${label}"></progress></div>`;
  }).join('')}</div>`;
}

export function overview() {
  const d = state.data,
    s = d.stats,
    open = d.jobs.filter(active),
    ready = d.jobs.filter((j) => j.status === 'READY');
  return (
    pageHeading({
      kicker: 'YOUR WORKSHOP AT A GLANCE',
      title: `${greeting()}, ${state.user.name.split(' ')[0]}.`,
      subtitle: 'A fresh look at the repairs, people, and little details that need you.',
      action: 'new-job',
      actionLabel: 'New work order',
    }) +
    statGrid(
      statCard('Open repairs', s.activeJobs, `${s.overdueJobs ? `<strong>${s.overdueJobs} overdue</strong>` : 'On track'} · across your workbench`, 'tool'),
      statCard('Awaiting approval', s.awaitingApproval, 'Estimates ready for a customer decision', 'clock', 'amber'),
      statCard('Ready for pickup', s.readyForPickup, 'Fixed, checked, and ready to go', 'check', 'green'),
      statCard('Payments received', money(s.collectedPaymentsCents), 'All recorded payments · USD', 'money', 'lilac'),
    ) +
    `<div class="dashboard-grid"><div>${panel({
      title: `On the workbench <span class="muted">(${s.activeJobs})</span>`,
      subtitle: 'Keep every repair moving toward a happy handover.',
      aside: textLink('All work orders', '#jobs'),
      body: jobTable(open.filter((j) => match(j.deviceModel, j.customerName, j.id)).slice(0, 6)),
      footer: `<div class="table-bottom"><span>${open.length} open work orders</span><a href="#board">Switch to board view ${icon('arrow', 11)}</a></div>`,
    })}${panel({
      title: 'A little progress, at every stage',
      subtitle: 'Where your open repairs are right now',
      aside: pill('Repair pipeline', 'board'),
      body: pipeline(open),
      extraClass: 'space-top',
    })}</div><aside class="aside-stack"><section class="bench-card"><div class="bench-art">${icon('tool', 80)}</div><h2>Less waiting.<br>More fixing.</h2><p>Give your customers a clear estimate and a link to approve it.</p><a class="btn small" href="#jobs">View work orders ${icon('arrow', 12)}</a></section>${panel({
      title: 'Ready for their next chapter',
      aside: pill(`${s.readyForPickup} ready`),
      body: `<div class="pickups">${ready.map(pickupRow).join('') || emptyState('Nothing waiting', 'Finished repairs will appear here.', 'check')}</div>`,
    })}${panel({
      title: 'Around the shop',
      aside: textLink('View log', '#activity'),
      body: d.activity.slice(0, 3).map(activityItem).join('') || emptyState('A clean slate', 'Your workshop activity will appear here.', 'activity'),
    })}</aside></div>`
  );
}
