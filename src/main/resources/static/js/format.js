/** Pure formatting helpers. No DOM, no state. */
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export const money = (cents) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format((cents || 0) / 100);

export const pretty = (value) =>
  String(value)
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const due = (date) =>
  new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export const ago = (value) => {
  const n = Math.max(0, Math.floor((Date.now() - new Date(value)) / 60000));
  return n < 1
    ? 'Just now'
    : n < 60
      ? `${n}m ago`
      : n < 1440
        ? `${Math.floor(n / 60)}h ago`
        : new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export const initials = (name) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((v) => v[0])
    .join('')
    .toUpperCase();

export const workOrderId = (id) => `WO-${String(id).padStart(4, '0')}`;
export const invoiceId = (id) => `INV-${String(id).padStart(4, '0')}`;

/** Convert a decimal string such as "12.5" to integer cents. Throws on invalid input. */
export function cents(value) {
  if (!/^\d+(\.\d{1,2})?$/.test(String(value)))
    throw new Error('Enter an amount with at most two decimal places.');
  const [d, f = ''] = String(value).split('.');
  return Number(d) * 100 + Number(f.padEnd(2, '0'));
}
