import { z } from "zod";

/** Clave de `sessionStorage`: la sesión del supervisor muere al cerrar la pestaña. */
export const SESSION_KEY = "syncpulse.supervisor";

const SessionSchema = z.object({
  adminKey: z.string().min(1),
  eventId: z.string().min(1).max(128),
});
export type SupervisorSession = z.infer<typeof SessionSchema>;

/** Lee la sesión guardada; si falta o está corrupta, devuelve `null`. Nunca toca `localStorage`. */
export function loadSession(): SupervisorSession | null {
  let raw: string | null;
  try {
    raw = sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const parsed = SessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveSession(session: SupervisorSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(SessionSchema.parse(session)));
}

export function clearSession(): void {
  sessionStorage.removeItem(SESSION_KEY);
}
