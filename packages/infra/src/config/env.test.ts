import { describe, expect, it } from "vitest";
import { loadEnv } from "./env";

const base = {
  DATABASE_URL: "postgres://u:p@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379/0",
  VERIFICATION_CODE_SECRET: "x".repeat(32),
  AUTH_SECRET: "y".repeat(32),
  STORAGE_LOCAL_DIR: "/data/storage",
};

describe("loadEnv", () => {
  it("defaults to no CDN", () => {
    expect(loadEnv(base).CDN_PROVIDER).toBe("none");
  });

  it("requires the zone, hosts and keys when EdgeOne is chosen", () => {
    expect(() => loadEnv({ ...base, CDN_PROVIDER: "edgeone" })).toThrow(/EDGEONE_ZONE_ID[\s\S]*CDN_PURGE_HOSTS/);
    const env = loadEnv({
      ...base,
      CDN_PROVIDER: "edgeone",
      EDGEONE_ZONE_ID: "zone-x",
      CDN_PURGE_HOSTS: "a.cn,www.a.cn",
      TENCENT_SECRET_ID: "id",
      TENCENT_SECRET_KEY: "key",
    });
    expect(env.CDN_PURGE_HOSTS).toBe("a.cn,www.a.cn");
  });
});
