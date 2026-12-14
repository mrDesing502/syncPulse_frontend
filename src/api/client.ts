import type { ZodType } from "zod";

/** Código del campo `error` del servidor, o uno de los dos propios del cliente. */
export type ApiErrorCode = "network_error" | "invalid_response" | (string & {});

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  /** Segundos de espera pedidos por el servidor (`Retry-After`). */
  readonly retryAfter: number | undefined;
  readonly details: unknown;

  constructor(init: {
    status: number;
    code: ApiErrorCode;
    retryAfter?: number | undefined;
    details?: unknown;
  }) {
    super(`${String(init.status)} ${init.code}`);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    this.retryAfter = init.retryAfter;
    this.details = init.details;
  }
}

export interface ApiResult<T> {
  data: T;
  status: number;
  /** True si el servidor devolvió una respuesta repetida (`Idempotent-Replay: true`). */
  idempotentReplay: boolean;
  headers: Headers;
}

export interface ApiRequest<T> {
  schema: ZodType<T>;
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Base de la API: vacía = mismo origen (proxy de Vite). */
export function apiBaseUrl(): string {
  return import.meta.env.VITE_API_URL ?? "";
}

function parseRetryAfter(value: string | null): number | undefined {
  if (value === null) return undefined;
  const secs = Number(value);
  if (Number.isFinite(secs) && secs >= 0) return secs;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text === "") return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export async function apiFetch<T>(
  path: string,
  { schema, method = "GET", body, token, headers, signal }: ApiRequest<T>,
  baseUrl: string = apiBaseUrl(),
): Promise<ApiResult<T>> {
  const reqHeaders: Record<string, string> = { Accept: "application/json", ...headers };
  if (body !== undefined) reqHeaders["Content-Type"] = "application/json";
  if (token !== undefined) reqHeaders.Authorization = `Bearer ${token}`;

  const init: RequestInit = { method, headers: reqHeaders };
  if (body !== undefined) init.body = JSON.stringify(body);
  if (signal) init.signal = signal;

  let res: Response;
  try {
    res = await fetch(baseUrl + path, init);
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new ApiError({ status: 0, code: "network_error", details: cause });
  }

  const json = await readJson(res);

  if (!res.ok) {
    const code =
      typeof json === "object" && json !== null && "error" in json && typeof json.error === "string"
        ? json.error
        : "http_error";
    throw new ApiError({
      status: res.status,
      code,
      retryAfter: parseRetryAfter(res.headers.get("Retry-After")),
      details: json,
    });
  }

  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    throw new ApiError({ status: res.status, code: "invalid_response", details: parsed.error });
  }
  return {
    data: parsed.data,
    status: res.status,
    idempotentReplay: res.headers.get("Idempotent-Replay") === "true",
    headers: res.headers,
  };
}
