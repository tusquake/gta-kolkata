/** Shape returned by the API's GET /health endpoint. */
export interface HealthResponse {
  status: 'ok' | 'degraded';
  uptime: number;
  db: { connected: boolean; error?: string };
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Fetches /api/health. Never throws: API-down is a normal state the UI must handle. */
export async function fetchHealth(
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 4000,
): Promise<ApiResult<HealthResponse>> {
  try {
    const res = await fetchImpl('/api/health', {
      signal: AbortSignal.timeout(timeoutMs),
    });
    // 503 still carries a valid body (db down), so parse it either way.
    const data = (await res.json()) as HealthResponse;
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'unknown error',
    };
  }
}
