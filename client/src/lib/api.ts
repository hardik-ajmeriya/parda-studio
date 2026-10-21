// Small fetch wrapper. Keeps the access token in memory and refreshes it once on a 401.
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };

async function raw<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(`/api${path}`, { ...init, headers, credentials: 'include' });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    const e = body.error ?? {};
    const fallback = res.status >= 500 ? 'Server is not reachable. Is it running?' : 'Something went wrong';
    throw new ApiError(res.status, e.code ?? 'ERROR', e.message ?? fallback, e.fields);
  }
  return body.data as T;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await raw<T>(path, init);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401 && accessToken && !path.startsWith('/auth/')) {
      const r = await raw<{ accessToken: string }>('/auth/refresh', { method: 'POST' }).catch(() => null);
      if (r) {
        setAccessToken(r.accessToken);
        return raw<T>(path, init);
      }
    }
    throw err;
  }
}

export const post = <T>(path: string, body?: unknown) => api<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

/** Downloads a file that needs the admin token (e.g. a PDF) and opens it in a new tab. */
export async function openAuthed(path: string) {
  const res = await fetch(`/api${path}`, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}, credentials: 'include' });
  if (!res.ok) throw new ApiError(res.status, 'ERROR', 'Could not open the file');
  const url = URL.createObjectURL(await res.blob());
  window.open(url, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
