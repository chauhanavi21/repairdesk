import { esc } from '../format.js';
import { icon } from './icon.js';

export function toast(message, error = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' error' : '');
  el.innerHTML = `${icon(error ? 'alert' : 'check', 16)}<span>${esc(message)}</span><button aria-label="Dismiss notification">×</button>`;
  const stack = document.querySelector('#toasts');
  stack.append(el);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  el.querySelector('button').onclick = () => el.remove();
  setTimeout(() => el.remove(), 6000);
}
