import type { ApiEnvelope } from "@harborline/contracts";

export type ApiClientOptions = {
  baseUrl: string;
  fetcher?: typeof fetch;
};

export function normalizeApiBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/$/, "");
}

/** Carries the HTTP status so callers can tell a refusal from a lost connection. */
export class HarborlineApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "HarborlineApiError";
  }
}

export async function requestHarborlineApi<T>(
  path: string,
  options: ApiClientOptions,
  init?: RequestInit,
): Promise<T> {
  const fetcher = options.fetcher ?? fetch;
  const response = await fetcher(
    `${normalizeApiBaseUrl(options.baseUrl)}${path}`,
    {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    },
  );
  const payload = (await response.json()) as ApiEnvelope<T> & {
    error?: { message?: string; code?: string };
  };
  if (!response.ok) {
    throw new HarborlineApiError(
      payload.error?.message ?? `Request failed (${response.status})`,
      response.status,
      payload.error?.code,
    );
  }
  return payload.data;
}
