export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public issues?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request(method: Method, path: string, body?: unknown): Promise<Response> {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    // Visada siunčiame JSON – serveris tai naudoja kaip CSRF apsaugą.
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let msg = 'Įvyko klaida, bandykite dar kartą';
    let issues;
    try {
      const data = await res.json();
      if (data?.error) msg = data.error;
      issues = data?.issues;
      if (issues?.[0]?.message && data.error === 'Neteisingi duomenys') msg = issues[0].message;
    } catch {
      /* ne JSON */
    }
    throw new ApiError(res.status, msg, issues);
  }
  return res;
}

export const api = {
  get: async <T>(path: string) => (await request('GET', path)).json() as Promise<T>,
  post: async <T>(path: string, body: unknown = {}) => (await request('POST', path, body)).json() as Promise<T>,
  put: async <T>(path: string, body: unknown) => (await request('PUT', path, body)).json() as Promise<T>,
  patch: async <T>(path: string, body: unknown) => (await request('PATCH', path, body)).json() as Promise<T>,
  del: async <T>(path: string) => (await request('DELETE', path, {})).json() as Promise<T>,
  /** Atsisiunčia failą (pvz. SEPA XML). */
  download: async (path: string, body: unknown, fallbackName: string) => {
    const res = await request('POST', path, body);
    const blob = await res.blob();
    const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? fallbackName;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return { skipped: Number(res.headers.get('X-Skipped') ?? 0) };
  },
};
