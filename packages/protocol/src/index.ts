import { z } from "zod";

/**
 * Version of the message format shared by the extension and the server.
 * Bump it whenever an event or payload changes in a way older clients
 * can't understand. The server sends it on connect so a mismatch can be
 * reported to the user (see docs/ROADMAP.md, F1).
 */
export const PROTOCOL_VERSION = 1;

/** Response body of the server's `GET /health` endpoint. */
export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  version: z.string(),
  protocolVersion: z.number().int(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
