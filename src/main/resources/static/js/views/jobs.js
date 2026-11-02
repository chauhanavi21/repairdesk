import { state, active, match } from '../state.js';
import { today } from '../format.js';
import { icon } from '../components/icon.js';
import { pageHeading, panel, tabs, emptyState } from '../components/primitives.js';
import { jobTable, jobCard } from '../components/domain.js';

function filteredJobs() {
  return state.data.jobs.filter(
    (j) =>
      (!state.customerId || j.customerId === Number(state.customerId)) &&
      match(j.id, j.deviceModel, j.customerName, j.technicianName, j.serialNumber) &&
      (!state.filter ||
        state.filter === 'all' ||
        (state.filter === 'active' && active(j)) ||
        (state.filter === 'urgent' && j.priority === 'URGENT' && active(j)) ||
        (state.filter === 'overdue' && j.dueDate < today() && active(j)) ||
        j.status === state.filter),
  );
}

export function jobsPage() {
  const jobs = filteredJobs();
  return (
    pageHeading({
      kicker: 'WORK ORDER MANAGEMENT',
      title: 'A place for every repair.',
      subtitle: 'From the first hello to the final quality check.',
      action: 'new-job',
      actionLabel: 'New work order',
    }) +
    `<div class="toolbar">${tabs(
      [
        ['active', 'Open repairs'],
        ['all', 'All work orders'],
        ['urgent', 'Urgent'],
        ['overdue', 'Overdue'],
      ],
      state.filter,
    )}<a class="btn small" href="/api/reports/jobs.csv">${icon('download', 12)}Export all CSV</a></div>` +
    panel({
      body: jobTable(jobs),
      footer: `<div class="table-bottom"><span>${jobs.length} work orders${state.customerId ? ' · filtered by customer' : ''}</span>${state.customerId ? '<a href="#jobs">Clear customer filter</a>' : '<span>All amounts in USD</span>'}</div>`,
    })
  );
}

const COLUMNS = [
  ['Received', ['INTAKE', 'DIAGNOSING']],
  ['Estimates & approval', ['AWAITING_APPROVAL', 'APPROVED']],
  ['On the bench', ['IN_REPAIR']],
  ['Ready for pickup', ['READY']],
];

export function boardPage() {
  return (
    pageHeading({
      kicker: 'THE REPAIR PIPELINE',
      title: 'One bench. A shared picture.',
      subtitle: 'See what is moving, what is waiting, and what is ready to go.',
      action: 'new-job',
      actionLabel: 'New work order',
    }) +
    `<div class="board">${COLUMNS.map(([label, statuses]) => {
      const jobs = state.data.jobs.filter(
        (j) => statuses.includes(j.status) && match(j.deviceModel, j.customerName, j.id),
      );
      return `<section class="board-column"><h2 class="board-label">${label}<span>${jobs.length}</span></h2>${jobs.map(jobCard).join('') || emptyState('All clear', 'Repairs at this stage will appear here.', 'check')}</section>`;
    }).join('')}</div>`
  );
}
