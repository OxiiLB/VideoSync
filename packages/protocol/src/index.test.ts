import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION, healthResponseSchema } from "./index";

describe("healthResponseSchema", () => {
  it("accepts a valid health response", () => {
    const body = { status: "ok", version: "0.0.1", protocolVersion: PROTOCOL_VERSION };
    expect(healthResponseSchema.parse(body)).toEqual(body);
  });

  it("rejects a response with a missing field", () => {
    expect(healthResponseSchema.safeParse({ status: "ok", version: "0.0.1" }).success).toBe(false);
  });
});
