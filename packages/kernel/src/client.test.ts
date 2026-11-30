import { describe, expect, it } from "vitest";
import { clientFromHeaders } from "./client";

const names = { ip: "x-client-ip", port: "x-client-port" };

describe("clientFromHeaders", () => {
  it("reads ip, port and user agent from the configured headers", () => {
    const headers = new Headers({
      "x-client-ip": "203.0.113.7",
      "x-client-port": "52011",
      "user-agent": "Mozilla/5.0",
    });
    expect(clientFromHeaders(headers, names)).toEqual({ ip: "203.0.113.7", port: 52011, userAgent: "Mozilla/5.0" });
  });

  it("takes the first address of a forwarded list", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" });
    expect(clientFromHeaders(headers, { ip: "x-forwarded-for" }).ip).toBe("203.0.113.7");
  });

  it("leaves missing or malformed values empty", () => {
    expect(clientFromHeaders(new Headers({ "x-client-port": "99999" }), names)).toEqual({
      ip: null,
      port: null,
      userAgent: null,
    });
    expect(clientFromHeaders(new Headers({ "x-client-port": "80" }), { ip: "x-client-ip" }).port).toBeNull();
  });
});
