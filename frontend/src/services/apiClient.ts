import { auth, isDevAuthBypass } from '../lib/firebase';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL;
const isLocalhostUrl =
  typeof configuredBaseUrl === 'string' &&
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configuredBaseUrl);
const BASE_URL =
  import.meta.env.PROD && isLocalhostUrl
    ? '/api/v1'
    : configuredBaseUrl || '/api/v1';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (auth?.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  } else if (isDevAuthBypass) {
    headers['x-dev-user-id'] = 'dev-user-1';
  }

  return headers;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    let code = 'REQUEST_FAILED';
    let message = `Request failed with status ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error) {
        code = data.error.code || code;
        message = data.error.message || message;
      }
    } catch {
      // ignore json parse error
    }
    throw new ApiError(res.status, code, message);
  }

  return res.json() as Promise<T>;
}
