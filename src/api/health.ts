import { z } from "zod";
import { apiFetch } from "./client";

export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  db: z.enum(["up", "down"]),
  api: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const { data } = await apiFetch("/health", {
    schema: HealthResponseSchema,
    ...(signal ? { signal } : {}),
  });
  return data;
}
