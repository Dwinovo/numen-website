import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { isAppError, newId } from "@numen/kernel";
import { ManualClock, MemoryObjectStorage, MemoryTtlStore } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createCatalog, type SubmitVersionInput } from "./catalog";
import { personaKind } from "./kinds/persona";
import { pluginKind } from "./kinds/plugin";
import { createKindRegistry } from "./kinds/registry";
import { skillKind } from "./kinds/skill";
import { catalogMigrations } from "./migrations";

// 用进程内的 PostgreSQL（PGlite）跑真实的迁移和查询，CI 里不需要数据库服务
async function setup() {
  const client = new PGlite({ extensions: { pg_trgm } });
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: catalogMigrations.folder });
  const clock = new ManualClock();
  const storage = new MemoryObjectStorage();
  const catalog = createCatalog({
    db,
    kinds: createKindRegistry([skillKind, personaKind, pluginKind]),
    store: new MemoryTtlStore(clock),
    storage,
    licenses: [{ key: "MIT", label: "MIT" }],
    clock,
  });
  await catalog.syncTags([
    { key: "mining", label: "挖矿" },
    { key: "building", label: "建筑" },
  ]);
  return { catalog, storage, clock };
}

const author = newId();

function skill(overrides: Partial<SubmitVersionInput> = {}): SubmitVersionInput {
  return {
    kind: "skill",
    authorId: author,
    submittedBy: author,
    meta: { name: "mining", title: "挖矿", summary: "找矿和下矿" },
    license: "MIT",
    tags: ["mining"],
    version: "1.0.0",
    notes: "",
    payload: {
      delivery: "package",
      objectKey: "k1",
      sha256: "a".repeat(64),
      size: 10,
      fileCount: 1,
      readmePath: "SKILL.md",
    },
    files: [{ path: "SKILL.md", size: 5, sha256: "b".repeat(64), content: "---\nname: mining\n---\n# 挖矿" }],
    publish: true,
    ...overrides,
  };
}

describe("catalog", () => {
  let ctx: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    ctx = await setup();
  });

  it("公开后出现在列表、搜索、标签筛选和详情里", async () => {
    await ctx.catalog.submitVersion(skill());
    const page = await ctx.catalog.list({ kind: "skill" });
    expect(page.items.map((i) => [i.name, i.version, i.tags])).toEqual([["mining", "1.0.0", ["mining"]]]);
    expect((await ctx.catalog.list({ q: "下矿" })).total).toBe(1);
    expect((await ctx.catalog.list({ q: "100%" })).total).toBe(0);
    expect((await ctx.catalog.list({ tags: ["building"] })).total).toBe(0);

    const detail = await ctx.catalog.find("skill", author, "mining");
    expect(detail?.readme).toContain("# 挖矿");
    expect(detail?.files).toEqual([{ path: "SKILL.md", size: 5 }]);
  });

  it("多个标签取交集", async () => {
    await ctx.catalog.submitVersion(skill());
    await ctx.catalog.submitVersion(
      skill({ meta: { name: "house", title: "盖房", summary: "盖房子" }, tags: ["mining", "building"] }),
    );
    const names = async (tags: string[]) => (await ctx.catalog.list({ tags })).items.map((i) => i.name).sort();
    expect(await names(["mining"])).toEqual(["house", "mining"]);
    expect(await names(["mining", "building"])).toEqual(["house"]);
    expect(await names(["mining", "mining"])).toEqual(["house", "mining"]);
  });

  it("等审核的版本不出现，也不改动线上的标题；审核通过后才替换", async () => {
    await ctx.catalog.submitVersion(skill());
    const { versionId } = await ctx.catalog.submitVersion(
      skill({ version: "1.1.0", meta: { name: "mining", title: "挖矿 2", summary: "新简介" }, publish: false }),
    );
    let detail = await ctx.catalog.find("skill", author, "mining");
    expect([detail?.title, detail?.version, detail?.versions.length]).toEqual(["挖矿", "1.0.0", 1]);

    await ctx.catalog.publishVersion(versionId);
    detail = await ctx.catalog.find("skill", author, "mining");
    expect([detail?.title, detail?.version, detail?.versions.length]).toEqual(["挖矿 2", "1.1.0", 2]);
  });

  it("从没公开过的资源不出现", async () => {
    await ctx.catalog.submitVersion(skill({ publish: false }));
    expect((await ctx.catalog.list({})).total).toBe(0);
    expect(await ctx.catalog.find("skill", author, "mining")).toBeNull();
  });

  it("版本号必须递增，许可证和标签必须存在", async () => {
    await ctx.catalog.submitVersion(skill({ version: "1.2.0" }));
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));
    expect(await code(ctx.catalog.submitVersion(skill({ version: "1.10.0" })))).toBe("ok");
    expect(await code(ctx.catalog.submitVersion(skill({ version: "1.9.9" })))).toBe("catalog.submission_invalid");
    expect(await code(ctx.catalog.submitVersion(skill({ version: "v2" })))).toBe("catalog.submission_invalid");
    expect(await code(ctx.catalog.submitVersion(skill({ version: "3.0.0", license: "GPL" })))).toBe(
      "catalog.submission_invalid",
    );
    expect(await code(ctx.catalog.submitVersion(skill({ version: "3.0.0", tags: ["nope"] })))).toBe(
      "catalog.submission_invalid",
    );
  });

  it("下载：同一访客一天只计一次，没有 CDN 地址时由应用转发内容", async () => {
    await ctx.storage.put("k1", new Uint8Array([1, 2, 3]), { contentType: "application/zip" });
    const { versionId } = await ctx.catalog.submitVersion(skill());
    const target = await ctx.catalog.download(versionId, "visitor-a");
    expect(target).toMatchObject({ type: "inline", fileName: "mining-1.0.0.zip" });
    await ctx.catalog.download(versionId, "visitor-a");
    await ctx.catalog.download(versionId, "visitor-b");
    expect((await ctx.catalog.find("skill", author, "mining"))?.downloadCount).toBe(2);
    expect(await ctx.catalog.download("not-an-id", "visitor-a")).toBeNull();
  });

  it("标签只能用在适用的资源类型上", async () => {
    await ctx.catalog.syncTags([
      { key: "mining", label: "挖矿", kinds: ["skill"] },
      { key: "roleplay", label: "角色扮演", kinds: ["persona"] },
    ]);
    expect((await ctx.catalog.tags("skill")).map((t) => t.key)).toEqual(["mining"]);
    const error = await ctx.catalog.submitVersion(skill({ tags: ["roleplay"] })).catch((e: unknown) => e);
    expect(isAppError(error) && error.code).toBe("catalog.submission_invalid");
  });
});
