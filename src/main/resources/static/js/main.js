/** Entry point: routing, rendering, event delegation, and form submission. */
import { state, titles, app, dialog } from './state.js';
import { api, setUnauthorizedHandler } from './api.js';
import { esc, cents } from './format.js';
import { brand } from './components/primitives.js';
import { toast } from './components/toast.js';
import { shellMarkup, setMenuOpen, isMenuOpen } from './components/shell.js';
import { overview } from './views/overview.js';
import { jobsPage, boardPage } from './views/jobs.js';
import { customersPage, partsPage } from './views/catalog.js';
import { invoicesPage, activityPage, settingsPage } from './views/billing.js';
import { loginScreen, portalScreen } from './views/public.js';
import * as forms from './dialogs/forms.js';
import * as estimates from './dialogs/estimates.js';
import * as details from './dialogs/details.js';
import { applyTheme, cycleTheme, themeLabel } from './theme.js';

const VIEWS = {
  overview,
  jobs: jobsPage,
  board: boardPage,
  customers: customersPage,
  parts: partsPage,
  invoices: invoicesPage,
  activity: activityPage,
  settings: settingsPage,
};

setUnauthorizedHandler(() => bootstrap());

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
  setMenuOpen(false);
  const hash = location.hash.slice(1);
  if (hash.startsWith('track/')) {
    state.portalToken = hash.slice(6);
    await loadPortal();
    return;
  }
  state.portalToken = '';
  if (!state.user) {
    app.innerHTML = loginScreen();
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

const load = async () => {
  state.data = await api('/overview');
};

async function loadPortal() {
  try {
    state.portal = await api('/portal/' + encodeURIComponent(state.portalToken));
    document.title = 'Track your repair · RepairDesk';
    app.innerHTML = portalScreen(state.portal);
  } catch (e) {
    app.innerHTML = `<main id="main" class="loading">${brand()}<h1>Tracking link unavailable</h1><p>${esc(e.message)}</p><a href="#overview" class="btn">Back to workshop sign-in</a></main>`;
  }
}

function shell() {
  app.innerHTML = shellMarkup();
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
  const updated = new Date(state.data.generatedAt).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  document.querySelector('#main').innerHTML =
    VIEWS[state.page]() +
    `<footer class="page-footer"><span>repairdesk · A little clarity for your workbench.</span><span>Updated ${updated} · ${state.demo ? 'Demo shop' : 'Workshop'}</span></footer>`;
}

async function refresh(notify = false) {
  if (state.busy || !state.user || state.portalToken) return;
  state.busy = true;
  const status = () => document.querySelector('#connection-text');
  try {
    await load();
    render();
    if (status()) status().textContent = 'All systems ready';
    if (notify) toast('Workshop updated.');
  } catch (e) {
    if (notify) toast(e.message, true);
    if (status()) status().textContent = 'Connection interrupted';
  } finally {
    state.busy = false;
  }
}

/** Click handlers keyed by data-action. Each receives (element, numericId). */
const ACTIONS = {
  'new-customer': () => forms.newCustomer(),
  'new-part': () => forms.newPart(),
  'new-account': () => forms.newAccount(),
  'new-job': () => forms.newJob(),
  'new-note': (_, id) => forms.newNote(id),
  retry: () => bootstrap(),
  'close-dialog': () => dialog.close(),
  'demo-login': () => {
    document.querySelector('#email').value = 'owner@repairdesk.local';
    document.querySelector('#password').value = 'RepairDemo!2026';
    document.querySelector('#login-form').requestSubmit();
  },
  logout: async () => {
    await api('/auth/logout', { method: 'POST' });
    state.user = null;
    state.data = null;
    dialog.close();
    return bootstrap();
  },
  menu: () => setMenuOpen(!isMenuOpen()),
  theme: (el) => {
    const mode = cycleTheme();
    el.title = themeLabel(mode);
    toast(themeLabel(mode));
  },
  refresh: () => refresh(true),
  'portal-refresh': async () => {
    await loadPortal();
    toast('Repair status updated.');
  },
  filter: (el) => {
    state.filter = el.dataset.value;
    render();
  },
  'job-detail': (_, id) => details.jobDetail(id),
  estimate: (_, id) => estimates.estimateForm(id),
  'estimate-add-part': (el) => estimates.addPart(el),
  'estimate-remove-part': (el) => estimates.removePart(el),
  invoice: (_, id) => details.invoiceDetail(id),
  print: () => window.print(),
  'copy-link': async (_, id) => {
    const j = state.data.jobs.find((j) => j.id === id);
    await navigator.clipboard.writeText(location.origin + '/#track/' + j.portalToken);
    toast('Private customer tracking link copied.');
  },
  restock: (_, id) => forms.restock(id),
  'part-history': (_, id) => details.partHistory(id),
  payment: (_, id) => forms.recordPayment(id),
  status: (el, id) => forms.changeStatus(id, el.dataset.status),
  decision: (el) => forms.estimateDecision(el.dataset.decision),
  'staff-list': async () => details.staffList(await api('/accounts')),
};

document.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const handler = ACTIONS[el.dataset.action];
  if (handler) Promise.resolve(handler(el, Number(el.dataset.id))).catch((e) => toast(e.message, true));
});

// Close the mobile drawer after choosing a destination.
document.addEventListener('click', (event) => {
  if (event.target.closest('.sidebar .nav-link')) setMenuOpen(false);
});

document.addEventListener('input', (event) => {
  if (event.target.id === 'search') {
    state.query = event.target.value;
    render();
  }
  if (event.target.closest('#operation-form')) estimates.previewQuote();
});
document.addEventListener('change', (event) => {
  if (event.target.closest('#operation-form')) estimates.previewQuote();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isMenuOpen()) {
    setMenuOpen(false);
    document.querySelector('.mobile-menu')?.focus();
    return;
  }
  if (
    event.key === '/' &&
    !dialog.open &&
    !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    document.querySelector('#search')?.focus();
  }
});

function operationPayload(form) {
  if (form.dataset.endpoint.endsWith('/estimate')) return estimates.estimatePayload(form);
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
  if (data.revision) data.revision = Number(data.revision);
  return data;
}

// Leaving the narrow layout while the drawer is open would otherwise leave the overlay behind.
window.matchMedia('(min-width: 900px)').addEventListener('change', (e) => e.matches && setMenuOpen(false));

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
      await api(form.dataset.endpoint, { method: form.dataset.method, body: JSON.stringify(operationPayload(form)) });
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
applyTheme();
bootstrap();
