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

  it("社区资源启用 CDN 时只允许 HTTPS 签名分发", () => {
    const cos = {
      ...base,
      STORAGE_PROVIDER: "cos",
      COS_BUCKET: "test",
      TENCENT_SECRET_ID: "id",
      TENCENT_SECRET_KEY: "key",
      STORAGE_PUBLIC_BASE_URL: "https://files.example",
    };
    expect(() => loadEnv(cos)).toThrow(/STORAGE_URL_SIGN_KEY/);
    const signed = { ...cos, STORAGE_URL_SIGN_KEY: "test" };
    expect(() => loadEnv(signed)).not.toThrow();
    expect(() => loadEnv({ ...signed, STORAGE_PUBLIC_BASE_URL: "http://files.example" })).toThrow(/HTTPS/);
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

  it("requires the Aliyun key, scene and prefix when Aliyun captcha is chosen, without Tencent keys", () => {
    expect(() => loadEnv({ ...base, HUMAN_CHECK_PROVIDER: "aliyun" })).toThrow(
      /ALIYUN_ACCESS_KEY_ID[\s\S]*ALIYUN_CAPTCHA_PREFIX/,
    );
    const env = loadEnv({
      ...base,
      HUMAN_CHECK_PROVIDER: "aliyun",
      ALIYUN_ACCESS_KEY_ID: "id",
      ALIYUN_ACCESS_KEY_SECRET: "secret",
      ALIYUN_CAPTCHA_SCENE_ID: "scene",
      ALIYUN_CAPTCHA_PREFIX: "prefix",
    });
    expect(env.HUMAN_CHECK_PROVIDER).toBe("aliyun");
  });
});
