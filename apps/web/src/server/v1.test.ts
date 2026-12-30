import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createKindRegistry, personaKind } from "@numen/catalog";
import { AppError, newId } from "@numen/kernel";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { communityDownload, gameProfile, websiteViewer } from "./community";
import { endpoint, resourceDetail, resources } from "./v1";

const deps = vi.hoisted(() => ({
  clientHeaders: { ip: "x-real-ip" },
  env: { SITE_URL: "https://numen.example" },
  rateLimiter: { consume: vi.fn() },
  identity: { accounts: { authorsByIds: vi.fn(), viewer: vi.fn() }, game: { verify: vi.fn() } },
  catalog: { download: vi.fn(), findById: vi.fn(), list: vi.fn(), kinds: { get: vi.fn() } },
}));
vi.mock("server-only", () => ({}));
vi.mock("./container", () => ({ container: () => deps }));
const request = (query = "", headers?: Record<string, string>) =>
  new Request(`https://numen.example/api/v1/resources${query}`, { headers });
const plain = { params: Promise.resolve({}) };
const resourceId = newId(),
  versionId = newId();
const author = { userId: newId(), username: "river", displayName: "小溪", official: false };
const row = {
  id: resourceId,
  authorId: author.userId,
  kind: "plugin",
  name: "sample",
  fileName: null,
  title: "采集",
  summary: "介绍",
  version: "1.0.0",
  latestVersionId: versionId,
  downloadCount: 0,
  likeCount: 1,
  lastReleasedAt: new Date(),
  internal: "不可返回",
};
const getFile = endpoint<{ resourceId: string; versionId: string }>((r, p) =>
  communityDownload(r, p.versionId, p.resourceId),
);
const params = Promise.resolve({ resourceId, versionId });

describe("资源分发 API v1", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    deps.rateLimiter.consume.mockResolvedValue({ allowed: true });
    deps.identity.accounts.authorsByIds.mockResolvedValue(new Map([[author.userId, author]]));
  });
  it("列表补作者和站内网址，只投影公开字段，插件直接给外链", async () => {
    deps.catalog.list.mockResolvedValue({ items: [row], page: 1, pageSize: 1, total: 2 });
    const result = await endpoint(resources)(request("?kind=plugin&sort=likes&pageSize=1"), plain);
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({
      items: [
        {
          resourceId,
          latestVersionId: versionId,
          webUrl: "https://numen.example/plugins/river/sample",
          authorUsername: "river",
          delivery: "link",
        },
      ],
      hasMore: true,
    });
    const links = [{ platform: "github", url: "https://github.com/example/sample" }];
    deps.catalog.findById.mockResolvedValue({
      ...row,
      license: "MIT",
      versions: [{ id: versionId, notes: "首发", payload: { delivery: "link", links } }],
    });
    const detail = await resourceDetail(resourceId);
    expect(detail).toMatchObject({ links, download: null, notes: "首发" });
    expect(detail).not.toHaveProperty("internal");
    expect(detail).not.toHaveProperty("fileName");
    expect(deps.identity.accounts.viewer).not.toHaveBeenCalled();
  });
  it("人设列表和详情只在顶层带原名，详情与契约人设样本一致", async () => {
    const spec = JSON.parse(
      readFileSync(new URL("../../../../docs/api/numen-api-v1.openapi.json", import.meta.url), "utf8"),
    );
    const sample =
      spec.paths["/api/v1/resources/{resourceId}"].get.responses["200"].content["application/json"].examples.persona
        .value;
    const bytes = readFileSync(new URL("../../../../docs/api/examples/小溪.md", import.meta.url));
    const persona = {
      ...row,
      id: sample.resourceId,
      kind: sample.kind,
      name: sample.name,
      title: sample.title,
      summary: sample.summary,
      authorId: sample.authorId,
      latestVersionId: sample.latestVersionId,
      fileName: sample.fileName,
      version: sample.version,
      downloadCount: sample.downloadCount,
      likeCount: sample.likeCount,
      lastReleasedAt: new Date(sample.updatedAt),
    };
    deps.identity.accounts.authorsByIds.mockResolvedValue(
      new Map([
        [
          sample.authorId,
          { userId: sample.authorId, username: sample.authorUsername, displayName: sample.authorDisplayName },
        ],
      ]),
    );
    deps.catalog.list.mockResolvedValue({ items: [persona], page: 1, pageSize: 24, total: 1 });
    deps.catalog.kinds.get.mockImplementation(createKindRegistry([personaKind]).get);
    deps.catalog.findById.mockResolvedValue({
      ...persona,
      license: sample.license,
      versions: [
        {
          id: sample.latestVersionId,
          notes: sample.notes,
          payload: {
            delivery: "package",
            readmePath: sample.fileName,
            size: bytes.length,
            sha256: createHash("sha256").update(bytes).digest("hex"),
          },
        },
      ],
    });
    const page = await resources(request("?kind=persona"));
    expect(page).toEqual(
      spec.paths["/api/v1/resources"].get.responses["200"].content["application/json"].examples.personaOnly.value,
    );
    expect(await resourceDetail(sample.resourceId)).toEqual(sample);
  });
  it("官网和游戏交付的原名与文件字节相同，响应头转义特殊字符", async () => {
    const fileName = "团子 (Lily's 100%).md";
    const body = new TextEncoder().encode("\uFEFF---\r\nname: 正文\r\n---\r\n你好 \n");
    deps.identity.accounts.viewer.mockResolvedValue(author);
    deps.identity.game.verify.mockResolvedValue(author);
    deps.catalog.download.mockResolvedValue({
      type: "inline",
      fileName,
      body,
      contentType: "text/markdown; charset=utf-8",
    });
    const web = await communityDownload(request(), versionId);
    const game = await getFile(request("", { authorization: "Bearer valid" }), { params });
    for (const response of [web, game]) {
      expect(response.headers.get("content-disposition")).toBe(
        "attachment; filename*=UTF-8''%E5%9B%A2%E5%AD%90%20%28Lily%27s%20100%25%29.md",
      );
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(body);
    }
  });
  it.each([
    "?kind=jar",
    "?page=10001",
    "?pageSize=49",
    "?page=1.5",
    "?sort=foo",
    "?page=1&page=2",
    `?q=${"x".repeat(81)}`,
  ])("拒绝非法列表查询 %s", async (query) => {
    const res = await endpoint(resources)(request(query), plain);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: { code: "invalid_request", requestId: expect.any(String) } });
    expect(deps.catalog.list).not.toHaveBeenCalled();
  });
  it("游客无法通过新旧下载或网页预览取得文件", async () => {
    await expect(websiteViewer(request())).rejects.toMatchObject({ kind: "unauthorized" });
    await expect(communityDownload(request(), versionId)).rejects.toMatchObject({ kind: "unauthorized" });
    const response = await getFile(request(), { params });
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "login_required" } });
    expect(deps.catalog.download).not.toHaveBeenCalled();
  });
  it("网页会话不能调用 /me，Bearer 失败不能退回 Cookie", async () => {
    deps.identity.accounts.viewer.mockResolvedValue(author);
    deps.identity.game.verify.mockRejectedValue(new AppError("unauthorized", "identity.invalid_token"));
    expect((await endpoint(gameProfile)(request(), plain)).status).toBe(401);
    const response = await getFile(request("", { authorization: "Bearer invalid" }), { params });
    expect(await response.json()).toMatchObject({ error: { code: "invalid_token" } });
    expect(deps.identity.accounts.viewer).not.toHaveBeenCalled();
    expect(deps.catalog.download).not.toHaveBeenCalled();
  });
  it("下载按资源和版本校验，签名跳转禁止缓存", async () => {
    deps.identity.game.verify.mockResolvedValue(author);
    deps.catalog.download.mockResolvedValue({ type: "redirect", url: "https://files.example/skill.zip?s=test" });
    const response = await getFile(request("", { authorization: "Bearer valid" }), { params });
    expect(deps.identity.game.verify).toHaveBeenCalledWith("Bearer valid", "resources:download");
    expect(deps.catalog.download).toHaveBeenCalledWith(versionId, expect.any(String), resourceId);
    expect(response.status).toBe(302);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
  it("限流时告知重试时间", async () => {
    deps.rateLimiter.consume.mockResolvedValue({ allowed: false, retryAfterSeconds: 17 });
    const response = await endpoint(resources)(request(), plain);
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("17");
  });
});
