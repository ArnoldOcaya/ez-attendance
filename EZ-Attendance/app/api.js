const BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const TIMEOUT_MS = 15000;

let token = null;
let onAuthError = () => {};

export const setToken = (value) => { token = value; };
export const setAuthErrorHandler = (handler) => { onAuthError = handler; };

/**
 * Sends a POST when there is a body, otherwise a GET. Rejects with a message fit to show the user.
 * The error has `offline: true` when no proper answer came back, otherwise the HTTP `status`.
 */
export async function api(path, body) {
  if (!BASE_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is not set. See .env.example.');
  }
  const sentToken = token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  let data;
  try {
    response = await fetch(BASE_URL + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(sentToken && { Authorization: `Bearer ${sentToken}` }),
      },
      body: body && JSON.stringify(body),
      signal: controller.signal,
    });
    data = await response.json();
  } catch {
    throw Object.assign(new Error('Could not reach the server. Check your connection and try again.'), { offline: true });
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    // Ignore late answers to a session that has already been replaced.
    if (data.code && sentToken === token) {
      onAuthError(data.code);
    }
    throw Object.assign(new Error(data.message ?? 'Something went wrong. Please try again.'), { status: response.status });
  }
  return data;
}
