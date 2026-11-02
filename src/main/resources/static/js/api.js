import { state } from './state.js';

/** Hook set by main.js so a 401 can send the user back to sign-in without a circular import. */
let onUnauthorized = async () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function api(path, options = {}) {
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
      await onUnauthorized();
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
