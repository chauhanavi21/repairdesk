const app = document.querySelector('#app'),
  dialog = document.querySelector('#dialog');
const state = {
  user: null,
  csrf: '',
  demo: false,
  data: null,
  page: 'overview',
  query: '',
  filter: 'active',
  customerId: null,
  portalToken: '',
  portal: null,
  busy: false,
};
const titles = {
  overview: 'Overview',
  jobs: 'Work orders',
  board: 'Repair board',
  customers: 'Customers',
  parts: 'Parts inventory',
  invoices: 'Invoices',
  activity: 'Activity log',
  settings: 'Shop settings',
};
const paths = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tool: 'm14 6-7 7-3 1-1 3 4 4 3-1 1-3 7-7 M14 6V2l4 4 4-1-1 5-4 1-3-5Z',
  board: 'M3 4h18v16H3z M9 4v16 M15 4v16',
  people:
    'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M17 4a4 4 0 0 1 0 8 M21 21v-2a4 4 0 0 0-3-4',
  box: 'm12 3 9 5-9 5-9-5 9-5Z M3 8v9l9 5 9-5V8 M12 13v9 M7 5.8l9 5',
  receipt: 'M5 3h14v19l-3-2-4 2-4-2-3 2V3Z M9 8h6 M9 12h6 M9 16h3',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  settings:
    'M9 3h6l1 3 3 1 2 5-2 2-1 4-4 3-3-1-4-1-3-4V9l3-2 2-4Z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  arrow: 'M5 12h14 m-5-5 5 5-5 5',
  chevron: 'm9 5 7 7-7 7',
  plus: 'M12 5v14 M5 12h14',
  search: 'M21 21l-5-5 M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z',
  calendar: 'M4 5h16v16H4z M16 3v4 M8 3v4 M4 11h16',
  clock: 'M12 8v5l3 2 M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0Z',
  check: 'm5 12 4 4L19 6',
  phone: 'M7 2h10v20H7z M11 18h2',
  laptop: 'M4 3h16v13H4z M1 20h22l-3-4H4l-3 4Z',
  tablet: 'M4 2h16v20H4z M11 18h2',
  console: 'M7 6h10l5 11-4 2-4-4h-4l-4 4-4-2L7 6Z M6 11h5 M8.5 8.5v5 M16 10h.01 M18 12h.01',
  logout: 'M9 4H3v16h6 M9 12h12 m-4-4 4 4-4 4',
  refresh: 'M20 7v5h-5 M4 17v-5h5 M6 6a8 8 0 0 1 14 3 M4 15a8 8 0 0 0 14 3',
  menu: 'M3 6h18 M3 12h18 M3 18h18',
  close: 'm6 6 12 12 M6 18 18 6',
  note: 'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h4',
  link: 'm10 13 4-4 M8 15l-2 2a4 4 0 0 1-5-5l5-5a4 4 0 0 1 5 0 M16 9l2-2a4 4 0 0 1 5 5l-5 5a4 4 0 0 1-5 0',
  shield: 'm12 3 9 4v6c0 6-9 9-9 9s-9-3-9-9V7l9-4Z m-4 9 3 3 5-6',
  mail: 'M3 4h18v16H3z m0 1 9 8 9-8',
  download: 'M12 3v12 m-5-5 5 5 5-5 M4 16v5h16v-5',
  print: 'M6 9V3h12v6 M6 17H3V9h18v8h-3 M6 14h12v7H6z',
  spark: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',
  alert: 'M12 3 2 21h20L12 3Z M12 9v5 M12 17h.01',
  money: 'M3 5h18v14H3z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z M6 9h.01 M18 15h.01',
};
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.tool}"/></svg>`;
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const money = (cents) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format((cents || 0) / 100);
const pretty = (value) =>
  String(value)
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
const badge = (value) => `<span class="badge ${esc(value)}">${pretty(value)}</span>`;
const glyph = (j) =>
  ({ PHONE: 'phone', LAPTOP: 'laptop', TABLET: 'tablet', CONSOLE: 'console' })[j.deviceType] ||
  'tool';
const owner = () => state.user?.role === 'OWNER';
const active = (j) => !['COLLECTED', 'CANCELLED'].includes(j.status);
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const due = (date) =>
  new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const ago = (value) => {
  const n = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000));
  return n < 1
    ? 'Just now'
    : n < 60
      ? `${n}m ago`
      : n < 1440
        ? `${Math.floor(n / 60)}h ago`
        : new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};
const initials = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((v) => v[0])
    .join('')
    .toUpperCase();
const empty = (title, description, g = 'tool') =>
  `<div class="empty">${icon(g, 27)}<strong>${esc(title)}</strong>${esc(description)}</div>`;
const brand = () => '<span class="wordmark">repair<span>desk</span><b>↗</b></span>';
const match = (...values) =>
  !state.query || values.some((v) => String(v).toLowerCase().includes(state.query.toLowerCase()));

async function api(path, options = {}) {
  const response = await fetch('/api' + path, {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof URLSearchParams)
        ? { 'Content-Type': 'application/json' }
        : {}),
      'X-CSRF-TOKEN': state.csrf,
      ...options.headers,
    },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    if (response.status === 401 && path !== '/auth/login') {
      state.user = null;
      await bootstrap();
    }
    throw new Error(
      error.detail ||
        (response.status === 401
          ? 'Please sign in again.'
          : `Request failed (${response.status}).`),
    );
  }
  return response.status === 204 ? null : response.json();
}
async function bootstrap() {
  try {
    const s = await api('/session');
    state.csrf = s.csrfToken;
    state.user = s.user;
    state.demo = s.demo;
    await route();
  } catch (e) {
    app.innerHTML = `<main id="main" class="loading">${brand()}<p>${esc(e.message)}</p><button class="btn" data-action="retry">Try again</button></main>`;
  }
}
async function route() {
  dialog.close();
  const hash = location.hash.slice(1);
  if (hash.startsWith('track/')) {
    state.portalToken = hash.slice(6);
    await loadPortal();
    return;
  }
  state.portalToken = '';
  if (!state.user) {
    login();
    return;
  }
  const [page, params] = hash.split('?');
  state.page = titles[page] ? page : 'overview';
  state.customerId = new URLSearchParams(params).get('customer');
  state.query = '';
  state.filter = state.page === 'jobs' ? 'active' : 'all';
  await load();
  shell();
}
async function load() {
  state.data = await api('/overview');
}
async function loadPortal() {
  try {
    state.portal = await api('/portal/' + encodeURIComponent(state.portalToken));
    portalScreen();
  } catch (e) {
    app.innerHTML = `<main id="main" class="loading">${brand()}<h1>Tracking link unavailable</h1><p>${esc(e.message)}</p><a href="#overview" class="btn">Back to workshop sign-in</a></main>`;
  }
}
function toast(message, error = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' error' : '');
  el.innerHTML = `${icon(error ? 'alert' : 'check', 16)}<span>${esc(message)}</span><button aria-label="Dismiss notification">×</button>`;
  const stack = document.querySelector('#toasts');
  stack.append(el);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  el.querySelector('button').onclick = () => el.remove();
  setTimeout(() => el.remove(), 6000);
}

function login() {
  app.innerHTML = `<main id="main" class="login"><section class="login-left">${brand()}<div class="login-kicker">A LITTLE LESS ADMIN. A LOT MORE REPAIR.</div><h1>Good repairs<br>start with a<br><em>clearer desk.</em></h1><p>From the first diagnosis to the final handover. A calmer way to run your independent repair shop.</p><div class="repair-illustration"><svg viewBox="0 0 440 240" fill="none" aria-hidden="true"><ellipse cx="213" cy="220" rx="180" ry="12" fill="#d9dfc8"/><rect x="66" y="37" width="257" height="155" rx="12" fill="#f7f8ef" stroke="#b9c5a3" stroke-width="2"/><rect x="81" y="52" width="227" height="121" rx="4" fill="#dbe3ca"/><path d="M42 192h305l-15 15H55l-13-15Z" fill="#c0cda9"/><rect x="104" y="75" width="56" height="69" rx="6" fill="#eff3e3"/><rect x="172" y="75" width="108" height="12" rx="4" fill="#becaa7"/><rect x="172" y="98" width="82" height="7" rx="3" fill="#c7d2b3"/><rect x="172" y="115" width="98" height="7" rx="3" fill="#c7d2b3"/><path d="m119 110 9 9 18-21" stroke="#9baa82" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="298" y="97" width="72" height="113" rx="11" fill="#879a70"/><rect x="306" y="106" width="56" height="89" rx="5" fill="#e2e9d2"/><circle cx="334" cy="202" r="3" fill="#d7e1c4"/><path d="m28 154 16 16 8-8-16-16-8 8Z M44 170l-22 22 8 8 22-22" fill="#a3b18d"/><circle cx="389" cy="63" r="24" fill="#d2ddbd"/><path d="M377 63h24 M389 51v24" stroke="#a2b18a" stroke-width="3"/></svg></div><div class="login-caption">${icon('spark', 14)} More devices fixed. Fewer things falling through the cracks.</div></section><section class="login-right"><div class="login-form-wrap"><div class="eyebrow">YOUR WORKSHOP, IN ONE PLACE</div><h2>Back to the bench.</h2><p class="login-sub">Sign in and see what needs a little attention.</p><form id="login-form" class="login-form"><div class="form-error" role="alert"></div><div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" autocomplete="username" value="${state.demo ? 'owner@repairdesk.local' : ''}" required maxlength="180"></div><div class="field"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required maxlength="72"></div><button class="btn primary" type="submit">Open the workshop ${icon('arrow')}</button></form>${state.demo ? `<div class="divider">TAKE A LOOK AROUND</div><button class="btn demo-login" data-action="demo-login">${icon('grid', 15)}Explore the demo shop ${icon('arrow', 14)}</button><p class="login-note">Password: <code>RepairDemo!2026</code><br>A fictional workshop. Changes are saved locally.</p>` : ''}</div></section></main>`;
}
function shell() {
  const nav = [
    ['overview', 'grid', 'Overview'],
    ['jobs', 'tool', 'Work orders'],
    ['board', 'board', 'Repair board'],
    ['customers', 'people', 'Customers'],
    ['parts', 'box', 'Parts inventory'],
    ['invoices', 'receipt', 'Invoices'],
  ];
  app.innerHTML = `<div class="overlay" data-action="menu"></div><aside class="sidebar" aria-label="Main navigation"><a href="#overview">${brand()}</a><div class="shop"><div class="shop-symbol">${icon('tool', 16)}</div><div><strong>Circuit House</strong><small>Independent repair studio</small></div></div><div class="nav-label">WORKSHOP</div><nav>${nav.map(([key, g, label]) => `<a href="#${key}" class="nav-link" data-page="${key}">${icon(g, 17)}${label}${key === 'jobs' ? `<span class="nav-count" id="job-count">${state.data.stats.activeJobs}</span>` : ''}</a>`).join('')}<div class="nav-gap"></div><div class="nav-label">YOUR BUSINESS</div><a href="#activity" class="nav-link" data-page="activity">${icon('activity', 17)}Activity log</a><a href="#settings" class="nav-link" data-page="settings">${icon('settings', 17)}Shop settings</a></nav><div class="sidebar-bottom"><div class="shop-note">${icon('spark', 18)}<strong>Repair more. Waste less.</strong><p>Every device back in someone's hands is one less in a landfill.</p><a href="#board">Keep the bench moving ${icon('arrow', 12)}</a></div><div class="profile"><div class="avatar">${esc(initials(state.user.name))}</div><a class="profile-copy" href="#settings"><strong>${esc(state.user.name)}</strong><small>${pretty(state.user.role)}</small></a><button data-action="logout" aria-label="Sign out" title="Sign out">${icon('logout', 16)}</button></div></div></aside><div class="shell"><header class="topbar"><div class="crumbs"><button class="mobile-menu" data-action="menu" aria-label="Toggle navigation" aria-expanded="false">${icon('menu', 20)}</button><span>Workshop</span><span class="crumb-arrow">${icon('chevron', 10)}</span><strong id="crumb-page"></strong></div><div class="tools"><label class="searchbox">${icon('search', 14)}<input id="search" type="search" aria-label="Search this view" placeholder="Search this view…"><kbd>/</kbd></label><span class="connection"><i class="green-dot"></i><span id="connection-text">All systems ready</span></span><button class="icon-btn" data-action="refresh" aria-label="Refresh workspace" title="Refresh workspace">${icon('refresh', 15)}</button></div></header>${state.demo ? '<div class="demo-banner">DEMO SHOP · Fictional customers and repairs · No real card charges</div>' : ''}<main id="main" class="content" tabindex="-1"></main></div>`;
  render();
}
function render() {
  if (!state.data || state.portalToken) return;
  document.title = titles[state.page] + ' · RepairDesk';
  document.querySelectorAll('[data-page]').forEach((a) => {
    const current = a.dataset.page === state.page;
    a.classList.toggle('active', current);
    current ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  });
  document.querySelector('#crumb-page').textContent = titles[state.page];
  document.querySelector('#job-count').textContent = state.data.stats.activeJobs;
  const views = {
    overview,
    jobs: jobsPage,
    board: boardPage,
    customers: customersPage,
    parts: partsPage,
    invoices: invoicesPage,
    activity: activityPage,
    settings: settingsPage,
  };
  document.querySelector('#main').innerHTML =
    views[state.page]() +
    `<footer class="page-footer"><span>repairdesk · A little clarity for your workbench.</span><span>Updated ${new Date(state.data.generatedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · ${state.demo ? 'Demo shop' : 'Workshop'}</span></footer>`;
}
function heading(kicker, title, subtitle, action = '', label = '') {
  return `<div class="page-heading"><div><div class="eyebrow">${esc(kicker)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="heading-actions"><span class="date">${icon('calendar', 13)}${new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>${action ? `<button class="btn primary" data-action="${action}" aria-label="${label}" title="${label}">${icon('plus', 14)}${label}</button>` : ''}</div></div>`;
}
function stat(label, value, foot, g, color = '') {
  return `<article class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon ${color}">${icon(g, 16)}</span></div><div class="stat-value mono">${value}</div><p class="stat-foot">${foot}</p></article>`;
}
function overview() {
  const d = state.data,
    s = d.stats,
    open = d.jobs.filter(active),
    greeting =
      new Date().getHours() < 12
        ? 'Good morning'
        : new Date().getHours() < 18
          ? 'Good afternoon'
          : 'Good evening';
  return (
    heading(
      'YOUR WORKSHOP AT A GLANCE',
      `${greeting}, ${state.user.name.split(' ')[0]}.`,
      'A fresh look at the repairs, people, and little details that need you.',
      'new-job',
      'New work order',
    ) +
    `<section class="stats" aria-label="Workshop statistics">${stat('Open repairs', s.activeJobs, `${s.overdueJobs ? `<strong>${s.overdueJobs} overdue</strong>` : 'On track'} · across your workbench`, 'tool')}${stat('Awaiting approval', s.awaitingApproval, 'Estimates ready for a customer decision', 'clock', 'amber')}${stat('Ready for pickup', s.readyForPickup, 'Fixed, checked, and ready to go', 'check', 'green')}${stat('Payments received', money(s.collectedPaymentsCents), 'All recorded payments · USD', 'money', 'lilac')}</section><div class="dashboard-grid"><div><section class="panel"><div class="panel-header"><div><h2>On the workbench <span class="muted">(${s.activeJobs})</span></h2><p>Keep every repair moving toward a happy handover.</p></div><a class="text-link" href="#jobs">All work orders ${icon('arrow', 12)}</a></div>${jobTable(open.filter((j) => match(j.deviceModel, j.customerName, j.id)).slice(0, 6))}<div class="table-bottom"><span>${open.length} open work orders</span><a href="#board">Switch to board view ${icon('arrow', 11)}</a></div></section><section class="panel space-top"><div class="panel-header"><div><h2>A little progress, at every stage</h2><p>Where your open repairs are right now</p></div><span class="pill">${icon('board', 11)}Repair pipeline</span></div><div class="pipeline">${[
      ['INTAKE', 'Received'],
      ['DIAGNOSING', 'Diagnosing'],
      ['AWAITING_APPROVAL', 'Approval'],
      ['IN_REPAIR', 'On the bench'],
      ['READY', 'Ready to go'],
    ]
      .map(([key, label]) => {
        const n = open.filter(
          (j) => j.status === key || (key === 'AWAITING_APPROVAL' && j.status === 'APPROVED'),
        ).length;
        return `<div class="pipeline-step"><p>${label}</p><strong>${n}</strong><progress class="progress" value="${n}" max="${Math.max(1, open.length)}" aria-label="${label}"></progress></div>`;
      })
      .join(
        '',
      )}</div></section></div><aside class="aside-stack"><section class="bench-card"><div class="bench-art">${icon('tool', 80)}</div><h2>Less waiting.<br>More fixing.</h2><p>Give your customers a clear estimate and a link to approve it.</p><a class="btn small" href="#jobs">View work orders ${icon('arrow', 12)}</a></section><section class="panel"><div class="panel-header"><h2>Ready for their next chapter</h2><span class="pill">${s.readyForPickup} ready</span></div><div class="pickups">${
      d.jobs
        .filter((j) => j.status === 'READY')
        .map(
          (j) =>
            `<button class="pickup device-button" data-action="job-detail" data-id="${j.id}"><span class="device-symbol">${icon(glyph(j), 17)}</span><span><strong>${esc(j.deviceModel)}</strong><small>${esc(j.customerName)}</small></span><span class="price">${money(j.totalCents)}</span></button>`,
        )
        .join('') || empty('Nothing waiting', 'Finished repairs will appear here.', 'check')
    }</div></section><section class="panel"><div class="panel-header"><h2>Around the shop</h2><a href="#activity" class="text-link">View log ${icon('arrow', 11)}</a></div>${d.activity.slice(0, 3).map(activityItem).join('') || empty('A clean slate', 'Your workshop activity will appear here.', 'activity')}</section></aside></div>`
  );
}
function jobTable(jobs) {
  if (!jobs.length)
    return empty('A clear workbench', 'Change your filters or create a work order.', 'tool');
  return `<div class="table-scroll"><table><thead><tr><th>DEVICE / WORK ORDER</th><th>CUSTOMER</th><th>STATUS</th><th>DUE DATE</th><th>ESTIMATE</th><th>DETAILS</th></tr></thead><tbody>${jobs.map((j) => `<tr><td><button class="device device-button" data-action="job-detail" data-id="${j.id}"><span class="device-symbol">${icon(glyph(j), 19)}</span><span><strong>${esc(j.deviceModel)}</strong><small>WO-${String(j.id).padStart(4, '0')} · ${pretty(j.deviceType)}${j.priority === 'URGENT' ? ' · Urgent' : ''}</small></span></button></td><td>${esc(j.customerName)}</td><td>${badge(j.status)}</td><td>${j.dueDate < today() && active(j) ? badge('OVERDUE') : due(j.dueDate)}</td><td class="mono">${j.quoteRevision ? money(j.totalCents) : 'Not estimated'}</td><td><button class="icon-btn" data-action="job-detail" data-id="${j.id}" aria-label="View work order ${j.id}">${icon('arrow', 13)}</button></td></tr>`).join('')}</tbody></table></div>`;
}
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
function jobsPage() {
  const jobs = filteredJobs();
  return (
    heading(
      'WORK ORDER MANAGEMENT',
      'A place for every repair.',
      'From the first hello to the final quality check.',
      'new-job',
      'New work order',
    ) +
    `<div class="toolbar"><div class="tabs">${[
      ['active', 'Open repairs'],
      ['all', 'All work orders'],
      ['urgent', 'Urgent'],
      ['overdue', 'Overdue'],
    ]
      .map(
        ([v, l]) =>
          `<button class="tab ${state.filter === v ? 'active' : ''}" data-action="filter" data-value="${v}">${l}</button>`,
      )
      .join(
        '',
      )}</div><a class="btn small" href="/api/reports/jobs.csv">${icon('download', 12)}Export all CSV</a></div><section class="panel">${jobTable(jobs)}<div class="table-bottom"><span>${jobs.length} work orders${state.customerId ? ' · filtered by customer' : ''}</span>${state.customerId ? '<a href="#jobs">Clear customer filter</a>' : '<span>All amounts in USD</span>'}</div></section>`
  );
}
function boardPage() {
  const groups = [
    ['Received', ['INTAKE', 'DIAGNOSING']],
    ['Estimates & approval', ['AWAITING_APPROVAL', 'APPROVED']],
    ['On the bench', ['IN_REPAIR']],
    ['Ready for pickup', ['READY']],
  ];
  return (
    heading(
      'THE REPAIR PIPELINE',
      'One bench. A shared picture.',
      'See what is moving, what is waiting, and what is ready to go.',
      'new-job',
      'New work order',
    ) +
    `<div class="board">${groups
      .map(([label, statuses]) => {
        const jobs = state.data.jobs.filter(
          (j) => statuses.includes(j.status) && match(j.deviceModel, j.customerName, j.id),
        );
        return `<section class="board-column"><h2 class="board-label">${label}<span>${jobs.length}</span></h2>${jobs.map((j) => `<button class="job-card" data-action="job-detail" data-id="${j.id}"><span class="job-id"><span>WO-${String(j.id).padStart(4, '0')}</span>${j.priority === 'URGENT' ? badge('URGENT') : icon(glyph(j), 14)}</span><h3>${esc(j.deviceModel)}</h3><p>${esc(j.customerName)}</p><div class="space-top">${badge(j.status)}</div><div class="job-card-bottom"><span>${due(j.dueDate)}</span><span>${j.quoteRevision ? money(j.totalCents) : 'Estimate pending'}</span></div></button>`).join('') || empty('All clear', 'Repairs at this stage will appear here.', 'check')}</section>`;
      })
      .join('')}</div>`
  );
}
function customersPage() {
  const customers = state.data.customers.filter((c) => match(c.name, c.email, c.phone));
  return (
    heading(
      'YOUR CUSTOMERS',
      'Good service starts with people.',
      'Keep the details handy and the conversation personal.',
      'new-customer',
      'Add customer',
    ) +
    `<div class="card-grid">${customers
      .map((c) => {
        const jobs = state.data.jobs.filter((j) => j.customerId === c.id);
        return `<article class="customer-card"><div class="customer-top"><div class="avatar">${esc(initials(c.name))}</div><span class="pill">${jobs.filter(active).length} open</span></div><h2>${esc(c.name)}</h2><p>${icon('mail', 12)} ${esc(c.email)}</p><p>${icon('phone', 12)} ${esc(c.phone)}</p><div class="customer-bottom"><span>${jobs.length} repairs in total</span><a href="#jobs?customer=${c.id}" class="text-link">View history ${icon('arrow', 11)}</a></div></article>`;
      })
      .join(
        '',
      )}</div>${customers.length ? '' : empty('Your next customer starts here', 'Add a customer or change the search.', 'people')}`
  );
}
function partsPage() {
  const parts = state.data.parts.filter((p) => match(p.name, p.sku));
  return (
    heading(
      'PARTS & STOCK',
      'The right part, right on hand.',
      'Track the parts you have, the parts promised, and what needs ordering.',
      owner() ? 'new-part' : '',
      'Add part',
    ) +
    `<section class="panel"><div class="panel-header"><h2>Parts catalog</h2><span class="pill">${state.data.stats.lowStockParts} low stock</span></div>${parts.length ? `<div class="table-scroll"><table><thead><tr><th>PART / SKU</th><th>ON HAND</th><th>RESERVED</th><th>AVAILABLE</th><th>UNIT PRICE</th><th>STOCK</th><th>ACTION</th></tr></thead><tbody>${parts.map((p) => `<tr><td><button class="device device-button" data-action="part-history" data-id="${p.id}"><span class="device-symbol">${icon('box', 17)}</span><span><strong>${esc(p.name)}</strong><small>${esc(p.sku)}</small></span></button></td><td>${p.quantity}</td><td>${p.reserved}</td><td>${p.quantity - p.reserved}</td><td class="mono">${money(p.priceCents)}</td><td><span class="badge ${p.quantity - p.reserved <= p.threshold ? 'AWAITING_APPROVAL' : 'PAID'}">${p.quantity - p.reserved <= p.threshold ? 'Running low' : 'In stock'}</span></td><td>${owner() ? `<button class="btn small" data-action="restock" data-id="${p.id}">${icon('plus', 12)}Receive stock</button>` : 'View only'}</td></tr>`).join('')}</tbody></table></div>` : empty('Start your parts catalog', 'Add the parts your workshop uses.', 'box')}</section><p class="callout space-top">${icon('box', 13)} Customer approval reserves a part. Starting the repair consumes it. Cancelling an approved repair releases its reservation. Select a part to inspect its stock history.</p>`
  );
}
const invoiceStatus = (i) =>
  i.paidCents === i.totalCents ? 'PAID' : i.paidCents ? 'PARTIAL' : 'UNPAID';
function invoicesPage() {
  const invoices = state.data.invoices.filter((i) =>
    match(i.id, i.jobId, i.customerName, i.deviceModel),
  );
  return (
    heading(
      'BILLING & COLLECTION',
      'A clear bill. A happy handover.',
      'Invoice snapshots, payment receipts, and a balance you can trust.',
    ) +
    `<section class="stats">${stat('Total invoiced', money(state.data.invoices.reduce((n, i) => n + i.totalCents, 0)), 'Across all issued invoices', 'receipt')}${stat('Payments received', money(state.data.stats.collectedPaymentsCents), 'Recorded receipts · all time', 'money', 'green')}${stat('Outstanding balance', money(state.data.invoices.reduce((n, i) => n + i.totalCents - i.paidCents, 0)), 'Collect before device handover', 'clock', 'amber')}${stat('Settled invoices', state.data.invoices.filter((i) => i.totalCents === i.paidCents).length, 'Fully paid or no-charge repairs', 'check', 'lilac')}</section><section class="panel">${invoices.length ? `<div class="table-scroll"><table><thead><tr><th>INVOICE</th><th>CUSTOMER / DEVICE</th><th>TOTAL</th><th>PAID</th><th>BALANCE</th><th>STATUS</th><th>DETAILS</th></tr></thead><tbody>${invoices.map((i) => `<tr><td>INV-${String(i.id).padStart(4, '0')}<small class="muted"> · WO-${i.jobId}</small></td><td><div class="device"><span><strong>${esc(i.customerName)}</strong><small>${esc(i.deviceModel)}</small></span></div></td><td class="mono">${money(i.totalCents)}</td><td class="mono">${money(i.paidCents)}</td><td class="mono">${money(i.totalCents - i.paidCents)}</td><td>${badge(invoiceStatus(i))}</td><td><button class="btn small" data-action="invoice" data-id="${i.id}">View invoice ${icon('arrow', 12)}</button></td></tr>`).join('')}</tbody></table></div>` : empty('Invoices will arrive here', 'Finish a repair to issue its invoice.', 'receipt')}</section>`
  );
}
function activityItem(a) {
  return `<div class="activity-item"><span class="activity-symbol">${icon(a.action.includes('PAYMENT') ? 'money' : a.action.includes('ESTIMATE') ? 'receipt' : a.action.includes('PART') ? 'box' : 'tool', 13)}</span><div class="activity-copy"><p>${esc(a.detail)}</p><small>${ago(a.createdAt)} · ${esc(a.actor)}</small></div></div>`;
}
function activityPage() {
  const items = state.data.activity.filter((a) => match(a.actor, a.action, a.detail));
  return (
    heading(
      'WORKSHOP JOURNAL',
      'The little details, kept together.',
      'The latest 50 changes across your shop, with an actor and a timestamp.',
    ) +
    `<section class="panel activity-full">${items.map(activityItem).join('') || empty('No matching entries', 'Try a different search.', 'activity')}</section>`
  );
}
function settingsPage() {
  const u = state.user;
  return (
    heading(
      'SHOP SETTINGS',
      'Your corner of the workshop.',
      'Your account, your colleagues, and the way this shop runs.',
      owner() ? 'new-account' : '',
      'Add staff member',
    ) +
    `<div class="settings-grid"><section class="panel pad"><h2>Your account</h2><div class="info-row"><span>Name</span><span>${esc(u.name)}</span></div><div class="info-row"><span>Email</span><span>${esc(u.email)}</span></div><div class="info-row"><span>Access</span>${badge(u.role)}</div><p class="callout">${owner() ? 'Owners manage parts, staff accounts, and payment receipts, as well as repairs.' : 'Technicians can intake devices, diagnose, prepare estimates, add notes, and progress approved repairs.'}</p><button class="btn" data-action="logout">${icon('logout', 13)}Sign out</button></section><section class="panel pad"><h2>At Circuit House</h2><div class="info-row"><span>Workspace</span><span>${state.demo ? 'Fictional demo workshop' : 'Workshop'}</span></div><div class="info-row"><span>Currency</span><span>USD · integer cents in storage</span></div><div class="info-row"><span>Version</span><span>RepairDesk 1.0.0</span></div><div class="info-row"><span>Data</span><a class="text-link" href="/api/reports/jobs.csv">Export work orders ${icon('download', 12)}</a></div><p class="callout">Payment entries record money received outside this application. RepairDesk does not charge cards or send emails. Customer tracking links grant access to one repair; share them privately.</p>${owner() ? '<button class="btn" data-action="staff-list">View staff accounts</button>' : ''}</section></div>`
  );
}

function field(label, name, type = 'text', o = {}) {
  const id = 'f-' + name,
    attrs = `id="${id}" name="${name}" ${o.optional ? '' : 'required'} ${o.maxlength ? `maxlength="${o.maxlength}"` : ''} ${type === 'number' ? `min="${o.min ?? 0}" max="${o.max ?? 1000000}" step="${o.step ?? 1}"` : ''} ${o.money ? 'data-money="true"' : ''} ${o.rate ? 'data-rate="true"' : ''}`;
  return `<div class="field${o.full ? ' full' : ''}"><label for="${id}">${label}</label>${
    type === 'select'
      ? `<select ${attrs}>${o.items
          .map((x) => {
            const [v, l] = Array.isArray(x) ? x : [x, pretty(x)];
            return `<option value="${esc(v)}" ${String(v) === String(o.value ?? '') ? 'selected' : ''}>${esc(l)}</option>`;
          })
          .join('')}</select>`
      : type === 'textarea'
        ? `<textarea ${attrs}>${esc(o.value ?? '')}</textarea>`
        : `<input ${attrs} type="${type}" value="${esc(o.value ?? '')}" ${type === 'password' ? 'minlength="12" autocomplete="new-password"' : ''}>`
  }${o.help ? `<small>${esc(o.help)}</small>` : ''}</div>`;
}
function openDialog(title, subtitle, body, footer = '') {
  dialog.innerHTML = `<div class="dialog-header"><div><h2 id="dialog-title">${esc(title)}</h2><p>${esc(subtitle)}</p></div><button class="icon-btn" data-action="close-dialog" aria-label="Close dialog">${icon('close', 15)}</button></div><div class="dialog-body">${body}</div>${footer ? `<div class="dialog-footer">${footer}</div>` : ''}`;
  if (!dialog.open) dialog.showModal();
}
function formDialog(title, subtitle, body, endpoint, method = 'POST', button = 'Save changes') {
  openDialog(
    title,
    subtitle,
    `<form id="operation-form" data-endpoint="${endpoint}" data-method="${method}"><div class="form-error" role="alert"></div><div class="form-grid">${body}</div></form>`,
    `<button class="btn" data-action="close-dialog">Go back</button><button class="btn primary" type="submit" form="operation-form">${esc(button)}</button>`,
  );
}
function moneyLines(j, totalLabel = 'Total estimate') {
  return `<div class="money-lines"><div class="info-row"><span>Labor & service</span><span>${money(j.laborCents)}</span></div>${j.partQuantity ? `<div class="info-row"><span>${esc(j.partName)} × ${j.partQuantity}</span><span>${money(j.partUnitCents * j.partQuantity)}</span></div>` : ''}<div class="info-row"><span>Tax</span><span>${money(j.taxCents)}</span></div><div class="info-row"><span>${esc(totalLabel)}</span><span>${money(j.totalCents)}</span></div></div>`;
}
const nextStatus = (j) =>
  ({
    INTAKE: ['DIAGNOSING', 'Start diagnosis'],
    APPROVED: ['IN_REPAIR', 'Start repair'],
    IN_REPAIR: ['READY', 'Ready for pickup'],
    READY: ['COLLECTED', 'Collect device'],
  })[j.status];
function jobDetail(id) {
  const j = state.data.jobs.find((j) => j.id === id);
  if (!j) return;
  const next = nextStatus(j),
    invoice = state.data.invoices.find((i) => i.jobId === j.id),
    url = location.origin + '/#track/' + j.portalToken;
  openDialog(
    j.deviceModel,
    `WO-${String(j.id).padStart(4, '0')} · ${j.customerName}`,
    `<div class="tabs">${badge(j.status)}${badge(j.priority)}</div><p class="description">${esc(j.issue)}</p><div class="detail-grid"><div class="info-row"><span>Technician</span><span>${esc(j.technicianName)}</span></div><div class="info-row"><span>Due</span><span>${due(j.dueDate)}</span></div><div class="info-row"><span>Serial</span><span>${esc(j.serialNumber) || 'Not recorded'}</span></div><div class="info-row"><span>Intake</span><span>${new Date(j.createdAt).toLocaleDateString()}</span></div></div><h3 class="detail-title">${icon('link', 14)}Customer tracking</h3><div class="callout"><a class="portal-link" href="#track/${j.portalToken}">${esc(url)}</a><div><button class="text-link" data-action="copy-link" data-id="${j.id}">Copy private tracking link ${icon('link', 11)}</button></div></div>${j.quoteRevision ? `<h3 class="detail-title">${icon('receipt', 14)}Estimate · revision ${j.quoteRevision} · ${pretty(j.approval === 'NONE' ? 'AWAITING_APPROVAL' : j.approval)}</h3><p class="description">${esc(j.quoteSummary)}</p>${moneyLines(j)}` : ''}${invoice ? `<button class="btn small" data-action="invoice" data-id="${invoice.id}">${icon('receipt', 12)}View invoice · ${money(invoice.totalCents - invoice.paidCents)} outstanding</button>` : ''}<h3 class="detail-title">${icon('note', 14)}Internal workshop notes</h3>${
      state.data.notes
        .filter((n) => n.jobId === id)
        .map(
          (n) =>
            `<div class="note"><p>${esc(n.body)}</p><small>${ago(n.createdAt)} · ${esc(n.author)}</small></div>`,
        )
        .join('') ||
      '<p class="description">No notes yet. These are visible only to shop staff.</p>'
    }`,
    `<button class="btn" data-action="new-note" data-id="${id}">Add note</button>${['INTAKE', 'DIAGNOSING', 'AWAITING_APPROVAL'].includes(j.status) ? `<button class="btn" data-action="estimate" data-id="${id}">${j.quoteRevision ? 'Revise estimate' : 'Prepare estimate'}</button>` : ''}${['INTAKE', 'DIAGNOSING', 'AWAITING_APPROVAL', 'APPROVED'].includes(j.status) ? `<button class="btn danger" data-action="status" data-id="${id}" data-status="CANCELLED">Cancel repair</button>` : ''}${next ? `<button class="btn primary" data-action="status" data-id="${id}" data-status="${next[0]}">${next[1]} ${icon('arrow', 12)}</button>` : ''}`,
  );
}
function create(action) {
  if (action === 'new-customer')
    return formDialog(
      'Add a customer',
      'The start of another good repair.',
      field('Full name', 'name', 'text', { full: true, maxlength: 100 }) +
        field('Email address', 'email', 'email', { full: true, maxlength: 180 }) +
        field('Phone number', 'phone', 'tel', { full: true, maxlength: 30 }),
      '/customers',
      'POST',
      'Add customer',
    );
  if (action === 'new-part' && owner())
    return formDialog(
      'Add a part',
      'Set up a part and its opening stock.',
      field('Part name', 'name', 'text', { full: true, maxlength: 100 }) +
        field('SKU', 'sku', 'text', {
          maxlength: 40,
          help: 'Letters, digits, hyphens, or underscores.',
        }) +
        field('Selling price (USD)', 'priceCents', 'number', {
          money: true,
          value: '0.00',
          step: '.01',
          max: 100000,
        }) +
        field('Opening quantity', 'quantity', 'number', { value: 0 }) +
        field('Low stock threshold', 'threshold', 'number', { value: 3 }),
      '/parts',
      'POST',
      'Add part',
    );
  if (action === 'new-account' && owner())
    return formDialog(
      'Add a staff member',
      'Create access to your workshop.',
      field('Name', 'name', 'text', { full: true, maxlength: 80 }) +
        field('Email', 'email', 'email', { full: true, maxlength: 180 }) +
        field('Password', 'password', 'password', {
          full: true,
          maxlength: 72,
          help: '12+ characters, no more than 72 UTF-8 bytes.',
        }) +
        field('Role', 'role', 'select', { full: true, items: ['TECHNICIAN', 'OWNER'] }),
      '/accounts',
      'POST',
      'Create account',
    );
  if (action === 'new-job') {
    if (!state.data.customers.length)
      return formDialog(
        'Add your first customer',
        'A work order needs a customer.',
        field('Full name', 'name', 'text', { full: true, maxlength: 100 }) +
          field('Email', 'email', 'email', { full: true, maxlength: 180 }) +
          field('Phone', 'phone', 'text', { full: true, maxlength: 30 }),
        '/customers',
        'POST',
        'Add customer',
      );
    const date = new Date();
    date.setDate(date.getDate() + 3);
    return formDialog(
      'New work order',
      'Give this device a clear path back to its owner.',
      field('Customer', 'customerId', 'select', {
        full: true,
        items: state.data.customers.map((c) => [c.id, c.name]),
      }) +
        field('Device type', 'deviceType', 'select', {
          items: ['LAPTOP', 'PHONE', 'TABLET', 'CONSOLE', 'OTHER'],
        }) +
        field('Priority', 'priority', 'select', { items: ['STANDARD', 'URGENT'] }) +
        field('Device model', 'deviceModel', 'text', { full: true, maxlength: 120 }) +
        field('Serial number', 'serialNumber', 'text', { optional: true, maxlength: 80 }) +
        field('Due date', 'dueDate', 'date', { value: date.toISOString().slice(0, 10) }) +
        field('Reported issue', 'issue', 'textarea', { full: true, maxlength: 1500 }) +
        field('Assigned technician', 'technicianId', 'select', {
          full: true,
          items: state.data.technicians.map((t) => [t.id, t.name]),
        }),
      '/jobs',
      'POST',
      'Create work order',
    );
  }
}
function estimate(id) {
  const j = state.data.jobs.find((j) => j.id === id);
  formDialog(
    'Prepare an estimate',
    `WO-${id} · A new version must be approved by the customer.`,
    field('Repair plan visible to customer', 'summary', 'textarea', {
      full: true,
      maxlength: 1500,
      value: j.quoteSummary,
    }) +
      field('Labor charge (USD)', 'laborCents', 'number', {
        money: true,
        step: '.01',
        max: 100000,
        value: (j.laborCents / 100).toFixed(2),
      }) +
      field('Tax rate (%)', 'taxBasisPoints', 'number', {
        rate: true,
        step: '.01',
        max: 25,
        value: (j.taxBasisPoints / 100).toFixed(2),
      }) +
      field('Replacement part', 'partId', 'select', {
        full: true,
        optional: true,
        value: j.partId ?? '',
        items: [
          ['', 'No replacement part'],
          ...state.data.parts.map((p) => [
            p.id,
            `${p.name} · ${money(p.priceCents)} · ${p.quantity - p.reserved} available`,
          ]),
        ],
      }) +
      field('Part quantity', 'partQuantity', 'number', {
        min: 1,
        max: 10000,
        value: j.partQuantity || 1,
        full: true,
      }) +
      '<div class="callout field full" id="quote-preview"></div>',
    `/jobs/${id}/estimate`,
    'POST',
    j.quoteRevision ? 'Send revised estimate' : 'Send estimate for approval',
  );
  previewQuote();
}
function cents(value) {
  if (!/^\d+(\.\d{1,2})?$/.test(String(value)))
    throw new Error('Enter an amount with at most two decimal places.');
  const [d, f = ''] = String(value).split('.');
  return Number(d) * 100 + Number(f.padEnd(2, '0'));
}
function previewQuote() {
  const form = document.querySelector('#operation-form');
  if (!form?.dataset.endpoint.endsWith('/estimate')) return;
  const part = state.data.parts.find((p) => p.id === Number(form.elements.partId.value));
  form.elements.partQuantity.disabled = !part;
  try {
    const labor = cents(form.elements.laborCents.value || 0),
      qty = part ? Number(form.elements.partQuantity.value) : 0,
      subtotal = labor + (part?.priceCents || 0) * qty,
      tax = Math.floor((subtotal * cents(form.elements.taxBasisPoints.value || 0) + 5000) / 10000);
    document.querySelector('#quote-preview').textContent =
      `Estimate total: ${money(subtotal + tax)} · Parts are reserved only after customer approval. Sending an estimate creates a new revision.`;
  } catch {
    document.querySelector('#quote-preview').textContent =
      'Enter valid amounts to preview the estimate.';
  }
}
function invoiceDetail(id) {
  const i = state.data.invoices.find((i) => i.id === id);
  if (!i) return;
  const payments = state.data.payments.filter((p) => p.invoiceId === id);
  openDialog(
    `Invoice INV-${String(i.id).padStart(4, '0')}`,
    `WO-${i.jobId} · ${pretty(invoiceStatus(i))}`,
    `<div class="invoice-document"><div class="invoice-heading"><div>${brand()}<p>Circuit House · Independent repair studio</p></div><div><h3>INVOICE</h3><p>INV-${String(i.id).padStart(4, '0')} · ${new Date(i.createdAt).toLocaleDateString()}</p></div></div><div class="invoice-bill">BILL TO<br><strong>${esc(i.customerName)}</strong><br>${esc(i.customerEmail)}<br>Device: ${esc(i.deviceModel)} · Work order ${i.jobId}</div>${moneyLines(i, 'Invoice total')}<div class="info-row"><span>Payments received</span><span>${money(i.paidCents)}</span></div><div class="info-row"><span>Balance due</span><span>${money(i.totalCents - i.paidCents)}</span></div>${payments.length ? `<div class="receipt-list"><strong>PAYMENT RECEIPTS</strong>${payments.map((p) => `<div>${new Date(p.createdAt).toLocaleDateString()} · ${pretty(p.method)} · ${money(p.amountCents)} · ${esc(p.reference)}</div>`).join('')}</div>` : ''}<p class="description">Thank you for giving your device another chapter. Payment receipts record funds received outside RepairDesk.</p></div>`,
    `<button class="btn" data-action="close-dialog">Close</button><button class="btn" data-action="print">${icon('print', 13)}Print invoice</button>${owner() && i.paidCents < i.totalCents ? `<button class="btn primary" data-action="payment" data-id="${i.id}">${icon('money', 13)}Record payment</button>` : ''}`,
  );
}
function portalScreen() {
  const p = state.portal;
  document.title = 'Track your repair · RepairDesk';
  const stages = [
      ['Received', 0],
      ['Diagnosis', 1],
      ['Approved', 2],
      ['Repair', 3],
      ['Ready', 4],
      ['Collected', 5],
    ],
    current = {
      INTAKE: 0,
      DIAGNOSING: 1,
      AWAITING_APPROVAL: 1,
      APPROVED: 2,
      IN_REPAIR: 3,
      READY: 4,
      COLLECTED: 5,
      CANCELLED: -1,
    }[p.status];
  app.innerHTML = `<main id="main" class="portal-shell"><header class="portal-top"><a href="#overview">${brand()}</a><span class="pill">${icon('shield', 11)}Private repair tracking</span></header><div class="portal-content"><div class="portal-eyebrow">CIRCUIT HOUSE · WORK ORDER ${p.jobId}</div><h1>Your device. Its next chapter.</h1><p class="portal-sub">Hi ${esc(p.customerFirstName)}, here is the latest on your ${esc(p.deviceModel)}.</p><section class="portal-card"><div class="toolbar"><h2>${esc(p.deviceModel)}</h2>${badge(p.status)}</div><div class="portal-steps">${stages.map(([name, n]) => `<div class="portal-step ${n <= current ? 'done' : ''}"><span>${n <= current ? icon('check', 13) : n + 1}</span>${name}</div>`).join('')}</div><div class="info-row"><span>Target completion</span><span>${due(p.dueDate)}</span></div><p class="description">${esc(p.issue)}</p><button class="text-link" data-action="portal-refresh">Refresh status ${icon('refresh', 12)}</button></section>${p.quoteRevision ? `<section class="portal-card"><span class="pill">Estimate · revision ${p.quoteRevision}</span><h2 class="space-top">A clear plan for your repair.</h2><p class="description">${esc(p.quoteSummary)}</p>${moneyLines(p)}${p.status === 'AWAITING_APPROVAL' ? `<p class="callout">Please review the scope and total. Approval authorizes this version of the repair and reserves the required parts.</p><div class="portal-decision"><button class="btn primary" data-action="decision" data-decision="APPROVED">${icon('check', 14)}Approve estimate</button><button class="btn" data-action="decision" data-decision="DECLINED">Decline & discuss</button></div>` : `<p class="callout">${p.approval === 'APPROVED' ? 'You approved this estimate. The workshop will keep your progress up to date.' : p.approval === 'DECLINED' ? 'You declined this estimate. Contact the workshop to discuss another option.' : 'This estimate is not awaiting a decision.'}</p>`}</section>` : '<section class="portal-card"><h2>A little diagnosis comes first.</h2><p class="description">Your technician will prepare an estimate after checking the device. You can review and approve it here.</p></section>'}${p.invoice ? `<section class="portal-card"><h2>Your repair invoice</h2><div class="info-row"><span>Total</span><span>${money(p.invoice.totalCents)}</span></div><div class="info-row"><span>Payments recorded</span><span>${money(p.invoice.paidCents)}</span></div><div class="info-row"><span>Balance at pickup</span><span>${money(p.invoice.totalCents - p.invoice.paidCents)}</span></div><p class="description">The workshop records payment when it receives your funds. No online card payment is taken through this link.</p></section>` : ''}<p class="portal-foot">Keep this private link safe; anyone with it can view this repair and decide on its estimate.<br>${state.demo ? 'Fictional demonstration · No real device or payment' : ''}<br><a href="#overview">Workshop sign-in ${icon('arrow', 10)}</a></p></div></main>`;
}

async function action(el) {
  const a = el.dataset.action,
    id = Number(el.dataset.id);
  if (a.startsWith('new-') && a !== 'new-note') return create(a);
  if (a === 'retry') return bootstrap();
  if (a === 'close-dialog') return dialog.close();
  if (a === 'demo-login') {
    document.querySelector('#email').value = 'owner@repairdesk.local';
    document.querySelector('#password').value = 'RepairDemo!2026';
    document.querySelector('#login-form').requestSubmit();
    return;
  }
  if (a === 'logout') {
    await api('/auth/logout', { method: 'POST' });
    state.user = null;
    state.data = null;
    dialog.close();
    return bootstrap();
  }
  if (a === 'menu') {
    const open = document.querySelector('.sidebar').classList.toggle('open');
    document.querySelector('.overlay').classList.toggle('open', open);
    document.querySelector('.mobile-menu').setAttribute('aria-expanded', String(open));
    return;
  }
  if (a === 'refresh') return refresh(true);
  if (a === 'portal-refresh') {
    await loadPortal();
    toast('Repair status updated.');
    return;
  }
  if (a === 'filter') {
    state.filter = el.dataset.value;
    render();
    return;
  }
  if (a === 'job-detail') return jobDetail(id);
  if (a === 'estimate') return estimate(id);
  if (a === 'invoice') return invoiceDetail(id);
  if (a === 'print') return window.print();
  if (a === 'copy-link') {
    const j = state.data.jobs.find((j) => j.id === id);
    await navigator.clipboard.writeText(location.origin + '/#track/' + j.portalToken);
    toast('Private customer tracking link copied.');
    return;
  }
  if (a === 'new-note')
    return formDialog(
      'Internal workshop note',
      `WO-${id} · Visible to staff only.`,
      field('What did you find?', 'body', 'textarea', { full: true, maxlength: 1500 }),
      `/jobs/${id}/notes`,
      'POST',
      'Save note',
    );
  if (a === 'restock') {
    const p = state.data.parts.find((p) => p.id === id);
    return formDialog(
      'Receive parts',
      p.name,
      field('Quantity received', 'quantity', 'number', { min: 1, value: 1, full: true }) +
        field('Supplier receipt or reason', 'reason', 'text', { full: true, maxlength: 200 }),
      `/parts/${id}/restock`,
      'POST',
      'Receive stock',
    );
  }
  if (a === 'part-history') {
    const p = state.data.parts.find((p) => p.id === id);
    return openDialog(
      p.name,
      `${p.sku} · Last 100 stock movements across the shop.`,
      state.data.movements
        .filter((m) => m.partId === id)
        .map(
          (m) =>
            `<div class="note"><p>${esc(m.reason)}${m.jobId ? ` · WO-${m.jobId}` : ''}</p><small>On hand ${m.quantityDelta >= 0 ? '+' : ''}${m.quantityDelta} · Reserved ${m.reservedDelta >= 0 ? '+' : ''}${m.reservedDelta} · ${ago(m.createdAt)} · ${esc(m.actor)}</small></div>`,
        )
        .join('') ||
        empty('No stock history', 'Stock receipts and repair usage appear here.', 'box'),
      '<button class="btn" data-action="close-dialog">Close</button>',
    );
  }
  if (a === 'payment') {
    const i = state.data.invoices.find((i) => i.id === id);
    return formDialog(
      'Record payment received',
      `INV-${id} · Record an external receipt; this does not charge a card.`,
      field('Amount received (USD)', 'amountCents', 'number', {
        money: true,
        step: '.01',
        min: '.01',
        max: ((i.totalCents - i.paidCents) / 100).toFixed(2),
        value: ((i.totalCents - i.paidCents) / 100).toFixed(2),
        full: true,
      }) +
        field('Method', 'method', 'select', {
          full: true,
          items: ['CASH', 'CARD', 'BANK_TRANSFER'],
        }) +
        field('Receipt reference', 'reference', 'text', { full: true, maxlength: 120 }) +
        `<input type="hidden" name="requestKey" value="${crypto.randomUUID()}">`,
      `/invoices/${id}/payments`,
      'POST',
      'Record receipt',
    );
  }
  if (a === 'status') {
    const status = el.dataset.status;
    return formDialog(
      pretty(
        status === 'CANCELLED'
          ? 'CANCEL_REPAIR'
          : status === 'COLLECTED'
            ? 'CONFIRM_COLLECTION'
            : 'UPDATE_REPAIR',
      ),
      `WO-${id} · This change is recorded in the activity log.`,
      `<input type="hidden" name="status" value="${status}"><p class="field full description">${status === 'CANCELLED' ? 'Cancel this repair and release any approved part reservation.' : status === 'IN_REPAIR' ? 'Start the approved repair. Reserved parts will be consumed from stock.' : status === 'READY' ? 'Confirm the repair passed your checks. An invoice snapshot will be issued.' : status === 'COLLECTED' ? 'Confirm the customer has collected the device. Its invoice must be settled.' : 'Move this work order into diagnosis.'}</p>`,
      `/jobs/${id}/status`,
      'PATCH',
      'Confirm',
    );
  }
  if (a === 'decision') {
    const p = state.portal,
      decision = el.dataset.decision;
    return formDialog(
      decision === 'APPROVED' ? 'Approve this estimate?' : 'Decline this estimate?',
      `${p.deviceModel} · Revision ${p.quoteRevision}`,
      `<input type="hidden" name="revision" value="${p.quoteRevision}"><input type="hidden" name="decision" value="${decision}"><p class="field full description">${decision === 'APPROVED' ? `You authorize the repair described above for ${money(p.totalCents)}. The workshop will reserve the required parts.` : 'The workshop will return to diagnosis. Contact the shop to discuss the next step.'}</p>`,
      `/portal/${state.portalToken}/decision`,
      'POST',
      decision === 'APPROVED' ? 'Approve repair' : 'Decline estimate',
    );
  }
  if (a === 'staff-list') {
    const accounts = await api('/accounts');
    return openDialog(
      'Your workshop team',
      'Owners manage the business; technicians handle repairs.',
      accounts
        .map(
          (a) =>
            `<div class="info-row"><span>${esc(a.name)}<br><small>${esc(a.email)}</small></span>${badge(a.role)}</div>`,
        )
        .join(''),
      '<button class="btn" data-action="close-dialog">Close</button>',
    );
  }
}
async function refresh(notify = false) {
  if (state.busy || !state.user || state.portalToken) return;
  state.busy = true;
  try {
    await load();
    render();
    const el = document.querySelector('#connection-text');
    if (el) el.textContent = 'All systems ready';
    if (notify) toast('Workshop updated.');
  } catch (e) {
    if (notify) toast(e.message, true);
    const el = document.querySelector('#connection-text');
    if (el) el.textContent = 'Connection interrupted';
  } finally {
    state.busy = false;
  }
}
document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (el) action(el).catch((e) => toast(e.message, true));
});
document.addEventListener('input', (event) => {
  if (event.target.id === 'search') {
    state.query = event.target.value;
    render();
  }
  if (event.target.closest('#operation-form')) previewQuote();
});
document.addEventListener('change', (event) => {
  if (event.target.closest('#operation-form')) previewQuote();
});
document.addEventListener('keydown', (event) => {
  if (
    event.key === '/' &&
    !dialog.open &&
    !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    document.querySelector('#search')?.focus();
  }
});
document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (!['login-form', 'operation-form'].includes(form.id)) return;
  event.preventDefault();
  const button =
    form.id === 'login-form'
      ? form.querySelector('button[type=submit]')
      : document.querySelector('[form="operation-form"]');
  if (button.disabled) return;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  form.querySelector('.form-error').textContent = '';
  try {
    if (form.id === 'login-form') {
      await api('/auth/login', { method: 'POST', body: new URLSearchParams(new FormData(form)) });
      await bootstrap();
    } else {
      const data = Object.fromEntries(new FormData(form));
      for (const input of form.querySelectorAll('input[type=number],select[name$="Id"]')) {
        if (input.disabled) continue;
        data[input.name] =
          input.dataset.money || input.dataset.rate
            ? cents(input.value)
            : input.value === ''
              ? null
              : Number(input.value);
      }
      if (form.dataset.endpoint.endsWith('/estimate')) {
        data.partId = data.partId || null;
        data.partQuantity = data.partId ? Number(data.partQuantity) : 0;
      }
      if (data.revision) data.revision = Number(data.revision);
      await api(form.dataset.endpoint, { method: form.dataset.method, body: JSON.stringify(data) });
      dialog.close();
      toast('Saved. A little more clarity for the workbench.');
      if (state.portalToken) await loadPortal();
      else {
        await load();
        render();
      }
    }
  } catch (e) {
    if (form.isConnected && dialog.open) form.querySelector('.form-error').textContent = e.message;
    else if (form.id === 'login-form' && form.isConnected)
      form.querySelector('.form-error').textContent = e.message;
    else toast(e.message, true);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
});
window.addEventListener('hashchange', () => route().catch((e) => toast(e.message, true)));
setInterval(() => {
  if (!document.hidden && !dialog.open && state.user && !state.portalToken) refresh();
}, 30000);
bootstrap();
