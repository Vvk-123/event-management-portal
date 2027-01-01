const TOKEN_KEY = 'event-portal-token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
  key: TOKEN_KEY,
};

export class RequestError extends Error {
  constructor(status, body) {
    super(body?.message ?? 'The server did not respond correctly. Please try again.');
    this.status = status;
    this.code = body?.code;
    /** Messages by field name, to show next to each input. */
    this.fields = Object.fromEntries(
      (body?.errors ?? []).map(({ field, message }) => [field, message]),
    );
  }
}

let onSessionEnd = () => {};
/** The auth provider uses this to react when the server no longer accepts the login. */
export const setSessionEndHandler = (handler) => {
  onSessionEnd = handler;
};

async function request(method, path, { body, query, signal } = {}) {
  const token = tokenStore.get();
  const isForm = body instanceof FormData;
  const url = query ? `/api${path}?${new URLSearchParams(query)}` : `/api${path}`;

  let response;
  try {
    response = await fetch(url, {
      method,
      signal,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        // The browser sets the type of a form itself, because it adds a boundary.
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
      },
      body: isForm || !body ? body : JSON.stringify(body),
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new RequestError(0, {
      message: 'Could not reach the server. Check your connection and try again.',
    });
  }

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new RequestError(response.status, result);
    if (response.status === 401 && token && error.code !== 'INVALID_CREDENTIALS') {
      onSessionEnd(token, error);
    }
    throw error;
  }
  return result;
}

export const api = {
  login: (credentials) => request('POST', '/auth/login', { body: credentials }),
  logout: () => request('POST', '/auth/logout'),
  me: (signal) => request('GET', '/auth/me', { signal }),
  publicEvents: (query, signal) => request('GET', '/events/public', { query, signal }),
  events: (query, signal) => request('GET', '/events', { query, signal }),
  createEvent: (form) => request('POST', '/events', { body: form }),
  deleteEvent: (id) => request('DELETE', `/events/${id}`),
  restoreEvent: (id) => request('POST', `/events/${id}/restore`),
  deleteEventPermanently: (id) => request('DELETE', `/events/${id}/permanent`),
  categories: (signal) => request('GET', '/categories', { signal }),
  createCategory: (category) => request('POST', '/categories', { body: category }),
};
