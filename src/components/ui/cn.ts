/** Une clases omitiendo los valores vacíos. */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export type Tone = "ok" | "warn" | "bad";

export const toneText: Record<Tone, string> = {
  ok: "text-status-ok",
  warn: "text-status-warn",
  bad: "text-status-bad",
};
