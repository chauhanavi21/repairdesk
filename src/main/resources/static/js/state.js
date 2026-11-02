/** Single shared application state. Modules import and mutate this object. */
export const state = {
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

export const titles = {
  overview: 'Overview',
  jobs: 'Work orders',
  board: 'Repair board',
  customers: 'Customers',
  parts: 'Parts inventory',
  invoices: 'Invoices',
  activity: 'Activity log',
  settings: 'Shop settings',
};

export const app = document.querySelector('#app');
export const dialog = document.querySelector('#dialog');

export const owner = () => state.user?.role === 'OWNER';
export const active = (j) => !['COLLECTED', 'CANCELLED'].includes(j.status);
export const match = (...values) =>
  !state.query || values.some((v) => String(v).toLowerCase().includes(state.query.toLowerCase()));
