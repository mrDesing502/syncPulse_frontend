import { apiFetch, ApiError } from "../api/client";
import {
  ConflictListSchema,
  ConflictSchema,
  EventStatsSchema,
  type Conflict,
  type EventStats,
  type ResolveConflictRequest,
} from "../shared";
import type { SupervisorSession } from "./session";

const enc = encodeURIComponent;

export async function fetchStats(
  session: SupervisorSession,
  signal?: AbortSignal,
): Promise<EventStats> {
  const { data } = await apiFetch(`/api/v1/events/${enc(session.eventId)}/stats`, {
    schema: EventStatsSchema,
    token: session.adminKey,
    ...(signal ? { signal } : {}),
  });
  return data;
}

export async function fetchOpenConflicts(
  session: SupervisorSession,
  signal?: AbortSignal,
): Promise<Conflict[]> {
  const { data } = await apiFetch(`/api/v1/events/${enc(session.eventId)}/conflicts?status=open`, {
    schema: ConflictListSchema,
    token: session.adminKey,
    ...(signal ? { signal } : {}),
  });
  return data.conflicts;
}

export async function resolveConflict(
  session: SupervisorSession,
  conflictId: string,
  body: ResolveConflictRequest,
): Promise<Conflict> {
  const { data } = await apiFetch(`/api/v1/conflicts/${enc(conflictId)}/resolve`, {
    schema: ConflictSchema,
    method: "POST",
    body,
    token: session.adminKey,
  });
  return data;
}

export function isUnauthorized(err: unknown): boolean {
  return err instanceof ApiError && err.status === 401;
}

/** El conflicto ya no está abierto: lo resolvió otra persona (409) o ya no existe (404). */
export function isGoneConflict(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 409 || err.status === 404);
}

/** Mensaje en español para un error de la API del supervisor. */
export function describeError(err: unknown): string {
  if (!(err instanceof ApiError)) return "Error inesperado.";
  switch (err.code) {
    case "network_error":
      return "Sin conexión con la API.";
    case "unauthorized":
      return "Clave de supervisor rechazada.";
    case "event_not_found":
      return "El evento no existe. Revisa el identificador.";
    case "admin_disabled":
      return "El servidor no tiene ADMIN_KEY configurada.";
    case "too_many_attempts":
      return err.retryAfter === undefined
        ? "Demasiados intentos; espera un momento."
        : `Demasiados intentos; espera ${err.retryAfter} s.`;
    case "already_resolved":
      return "Ese conflicto ya estaba resuelto (quizá por otro supervisor).";
    case "conflict_not_found":
      return "Ese conflicto ya no existe.";
    case "invalid_response":
      return "Respuesta del servidor con formato inesperado.";
    default:
      return `Error del servidor (${err.status}).`;
  }
}
