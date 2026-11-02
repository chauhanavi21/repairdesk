/** Screens shown outside the staff shell: sign-in and the customer tracking portal. */
import { state } from '../state.js';
import { esc, money, due } from '../format.js';
import { icon } from '../components/icon.js';
import { brand, badge, pill } from '../components/primitives.js';
import { moneyLines } from '../components/primitives.js';

const ILLUSTRATION =
  '<svg viewBox="0 0 440 240" fill="none" aria-hidden="true"><ellipse cx="213" cy="220" rx="180" ry="12" fill="#d9dfc8"/><rect x="66" y="37" width="257" height="155" rx="12" fill="#f7f8ef" stroke="#b9c5a3" stroke-width="2"/><rect x="81" y="52" width="227" height="121" rx="4" fill="#dbe3ca"/><path d="M42 192h305l-15 15H55l-13-15Z" fill="#c0cda9"/><rect x="104" y="75" width="56" height="69" rx="6" fill="#eff3e3"/><rect x="172" y="75" width="108" height="12" rx="4" fill="#becaa7"/><rect x="172" y="98" width="82" height="7" rx="3" fill="#c7d2b3"/><rect x="172" y="115" width="98" height="7" rx="3" fill="#c7d2b3"/><path d="m119 110 9 9 18-21" stroke="#9baa82" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="298" y="97" width="72" height="113" rx="11" fill="#879a70"/><rect x="306" y="106" width="56" height="89" rx="5" fill="#e2e9d2"/><circle cx="334" cy="202" r="3" fill="#d7e1c4"/><path d="m28 154 16 16 8-8-16-16-8 8Z M44 170l-22 22 8 8 22-22" fill="#a3b18d"/><circle cx="389" cy="63" r="24" fill="#d2ddbd"/><path d="M377 63h24 M389 51v24" stroke="#a2b18a" stroke-width="3"/></svg>';

export function loginScreen() {
  return `<main id="main" class="login"><section class="login-left">${brand()}<div class="login-kicker">A LITTLE LESS ADMIN. A LOT MORE REPAIR.</div><h1>Good repairs<br>start with a<br><em>clearer desk.</em></h1><p>From the first diagnosis to the final handover. A calmer way to run your independent repair shop.</p><div class="repair-illustration">${ILLUSTRATION}</div><div class="login-caption">${icon('spark', 14)} More devices fixed. Fewer things falling through the cracks.</div></section><section class="login-right"><div class="login-form-wrap"><div class="eyebrow">YOUR WORKSHOP, IN ONE PLACE</div><h2>Back to the bench.</h2><p class="login-sub">Sign in and see what needs a little attention.</p><form id="login-form" class="login-form"><div class="form-error" role="alert"></div><div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="username" value="${state.demo ? 'owner@repairdesk.local' : ''}" required maxlength="180"></div><div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required maxlength="72"></div><button class="btn primary" type="submit">Open the workshop ${icon('arrow')}</button></form>${
    state.demo
      ? `<div class="divider">TAKE A LOOK AROUND</div><button class="btn demo-login" data-action="demo-login">${icon('grid', 15)}Explore the demo shop ${icon('arrow', 14)}</button><p class="login-note">Password: <code>RepairDemo!2026</code><br>A fictional workshop. Changes are saved locally.</p>`
      : ''
  }</div></section></main>`;
}

const STAGES = ['Received', 'Diagnosis', 'Approved', 'Repair', 'Ready', 'Collected'];
const STAGE_INDEX = {
  INTAKE: 0,
  DIAGNOSING: 1,
  AWAITING_APPROVAL: 1,
  APPROVED: 2,
  IN_REPAIR: 3,
  READY: 4,
  COLLECTED: 5,
  CANCELLED: -1,
};

function estimateCard(p) {
  if (!p.quoteRevision)
    return '<section class="portal-card"><h2>A little diagnosis comes first.</h2><p class="description">Your technician will prepare an estimate after checking the device. You can review and approve it here.</p></section>';
  const outcome =
    p.approval === 'APPROVED'
      ? 'You approved this estimate. The workshop will keep your progress up to date.'
      : p.approval === 'DECLINED'
        ? 'You declined this estimate. Contact the workshop to discuss another option.'
        : 'This estimate is not awaiting a decision.';
  const decision =
    p.status === 'AWAITING_APPROVAL'
      ? `<p class="callout">Please review the scope and total. Approval authorizes this version of the repair and reserves the required parts.</p><div class="portal-decision"><button class="btn primary" data-action="decision" data-decision="APPROVED">${icon('check', 14)}Approve estimate</button><button class="btn" data-action="decision" data-decision="DECLINED">Decline & discuss</button></div>`
      : `<p class="callout">${outcome}</p>`;
  return `<section class="portal-card">${pill(`Estimate · revision ${p.quoteRevision}`)}<h2 class="space-top">A clear plan for your repair.</h2><p class="description">${esc(p.quoteSummary)}</p>${moneyLines(p)}${decision}</section>`;
}

const invoiceCard = (p) =>
  p.invoice
    ? `<section class="portal-card"><h2>Your repair invoice</h2><div class="info-row"><span>Total</span><span>${money(p.invoice.totalCents)}</span></div><div class="info-row"><span>Payments recorded</span><span>${money(p.invoice.paidCents)}</span></div><div class="info-row"><span>Balance at pickup</span><span>${money(p.invoice.totalCents - p.invoice.paidCents)}</span></div><p class="description">The workshop records payment when it receives your funds. No online card payment is taken through this link.</p></section>`
    : '';

export function portalScreen(p) {
  const current = STAGE_INDEX[p.status];
  return `<main id="main" class="portal-shell"><header class="portal-top"><a href="#overview">${brand()}</a>${pill('Private repair tracking', 'shield')}</header><div class="portal-content"><div class="portal-eyebrow">CIRCUIT HOUSE · WORK ORDER ${p.jobId}</div><h1>Your device. Its next chapter.</h1><p class="portal-sub">Hi ${esc(p.customerFirstName)}, here is the latest on your ${esc(p.deviceModel)}.</p><section class="portal-card"><div class="toolbar"><h2>${esc(p.deviceModel)}</h2>${badge(p.status)}</div><ol class="portal-steps">${STAGES.map((name, n) => `<li class="portal-step ${n <= current ? 'done' : ''}"><span>${n <= current ? icon('check', 13) : n + 1}</span>${name}</li>`).join('')}</ol><div class="info-row"><span>Target completion</span><span>${due(p.dueDate)}</span></div><p class="description">${esc(p.issue)}</p><button class="text-link" data-action="portal-refresh">Refresh status ${icon('refresh', 12)}</button></section>${estimateCard(p)}${invoiceCard(p)}<p class="portal-foot">Keep this private link safe; anyone with it can view this repair and decide on its estimate.<br>${state.demo ? 'Fictional demonstration · No real device or payment' : ''}<br><a href="#overview">Workshop sign-in ${icon('arrow', 10)}</a></p></div></main>`;
}
