/**
 * Responsive data table.
 *
 * columns: [{ key, label, render(row) -> html, className?, primary? }]
 *   - Every cell gets data-label so CSS can stack rows into cards on narrow screens.
 *   - The `primary` column becomes the card title on small screens.
 *
 * Returns an HTML string; the caller supplies the empty state.
 */
import { esc } from '../format.js';

export function dataTable({ columns, rows, rowKey = (r) => r.id, caption = '' }) {
  const head = columns
    .map((c) => `<th scope="col"${c.className ? ` class="${c.className}"` : ''}>${esc(c.label)}</th>`)
    .join('');
  const body = rows
    .map(
      (row) =>
        `<tr data-row="${esc(rowKey(row))}">${columns
          .map(
            (c) =>
              `<td data-label="${esc(c.label)}" class="${[c.className, c.primary ? 'cell-primary' : ''].filter(Boolean).join(' ')}">${c.render(row)}</td>`,
          )
          .join('')}</tr>`,
    )
    .join('');
  return `<div class="table-scroll"><table class="data-table">${caption ? `<caption class="sr-only">${esc(caption)}</caption>` : ''}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}
