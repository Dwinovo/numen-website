import { createHash } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { type Actor, isAppError, newId } from "@numen/kernel";
import { ManualClock, MemoryObjectStorage, MemoryTtlStore, RecordingUsageCounter } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it } from "vitest";
import { createCatalog, type SubmitVersionInput } from "./catalog";
import { outbox } from "./db/schema";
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
  const usage = new RecordingUsageCounter();
  const catalog = createCatalog({
    db,
    kinds: createKindRegistry([skillKind, personaKind, pluginKind]),
    store: new MemoryTtlStore(clock),
    storage,
    licenses: [{ key: "MIT", label: "MIT", summary: "保留版权声明就能随意用" }],
    likeReaction: "like",
    usage,
    clock,
  });
  // 测试里只关心事件和数据，提交人统一用作者自己
  const submit = (input: SubmitVersionInput) => catalog.submitVersion(input, actor);
  const events = async () => (await db.select().from(outbox)).map((e) => e.type);
  return { catalog, storage, clock, submit, events, usage };
}

const author = newId();
const actor: Actor = { userId: author, client: { ip: "1.2.3.4", port: null, userAgent: null } };

function skill(overrides: Partial<SubmitVersionInput> = {}): SubmitVersionInput {
  return {
    kind: "skill",
    authorId: author,
    meta: { name: "mining", title: "挖矿", summary: "找矿和下矿" },
    license: "MIT",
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

  it("公开后出现在列表、搜索和详情里", async () => {
    await ctx.submit(skill());
    const page = await ctx.catalog.list({ kind: "skill" });
    expect(page.items.map((i) => [i.name, i.version])).toEqual([["mining", "1.0.0"]]);
    expect((await ctx.catalog.list({ q: "下矿" })).total).toBe(1);
    expect((await ctx.catalog.list({ q: "100%" })).total).toBe(0);

    const detail = await ctx.catalog.find("skill", author, "mining");
    expect(detail).toEqual(await ctx.catalog.findById(page.items[0]!.id));
    expect(detail?.latestVersionId).toBe(detail?.versions[0]?.id);
    expect(JSON.stringify(detail)).not.toContain("# 挖矿");
    expect(JSON.stringify(detail)).not.toContain("objectKey");
    expect(detail?.files).toEqual([{ path: "SKILL.md", size: 5, sha256: "b".repeat(64) }]);
  });

  it("首投待审占名，拒绝、撤回释放，公开后下架仍保留", async () => {
    const other = skill({ authorId: newId() });
    const clash = { code: "catalog.name_taken" };
    const first = await ctx.submit(skill({ publish: false }));
    await expect(ctx.submit(other)).rejects.toMatchObject(clash);
    await ctx.catalog.rejectVersion(first.versionId, "拒绝", actor);
    const second = await ctx.submit({ ...other, publish: false });
    await expect(ctx.submit(skill({ version: "2.0.0" }))).rejects.toMatchObject(clash);
    await ctx.catalog.withdrawVersion({ authorId: other.authorId, versionId: second.versionId }, actor);
    const published = await ctx.submit(skill({ version: "2.0.0" }));
    await ctx.catalog.content.setTakenDown(published.resourceId, true);
    await expect(ctx.submit({ ...other, version: "2.0.0" })).rejects.toMatchObject(clash);
  });

  it("技能与人设可重名，人设按实际文件交付，旧 ZIP 的哈希不外发", async () => {
    const other = await ctx.submit(skill());
    const input = skill({
      kind: "persona",
      files: [{ path: "小溪.md", size: 6, sha256: "d".repeat(64), content: "你好" }],
    });
    if (input.payload.delivery !== "package") throw new Error();
    input.payload.readmePath = "小溪.md";
    const { resourceId, versionId } = await ctx.submit(input);
    await expect(ctx.submit({ ...input, authorId: newId() })).rejects.toMatchObject({ code: "catalog.name_taken" });
    expect((await ctx.catalog.findById(resourceId))?.versions[0]?.payload).toMatchObject({
      size: 6,
      sha256: "d".repeat(64),
    });
    expect(await ctx.catalog.download(versionId, "a", other.resourceId)).toBeNull();
    expect(await ctx.catalog.download(versionId, "a", resourceId)).toMatchObject({
      type: "inline",
      fileName: "小溪.md",
      body: new TextEncoder().encode("你好"),
    });
  });

  it("人设按公开版本显示原名，审核、更新和历史下载互不串版", async () => {
    const persona = (version: string, path: string, content: string) =>
      skill({
        kind: "persona",
        version,
        meta: { name: "river-guide", title: "河畔向导", summary: "向导" },
        payload: { delivery: "package", readmePath: path },
        files: [
          {
            path,
            content,
            size: Buffer.byteLength(content),
            sha256: createHash("sha256").update(content).digest("hex"),
          },
        ],
        publish: false,
      });
    const a = persona("1.0.0", "小溪.md", "\uFEFF---\r\nname: 原文\r\n---\r\n你好 \r\n");
    const b = persona("2.0.0", "小溪 夏日.md", "夏日\n");
    const { resourceId, versionId } = await ctx.submit({ ...a, publish: true });
    const check = async (id: string, fileName: string) => {
      const expected = { fileName, latestVersionId: id, name: "river-guide" };
      expect((await ctx.catalog.list({ kind: "persona" })).items[0]).toMatchObject(expected);
      expect((await ctx.catalog.cardsByIds([resourceId])).get(resourceId)).toMatchObject(expected);
      expect(await ctx.catalog.findById(resourceId)).toMatchObject(expected);
      expect((await ctx.catalog.resourcesOfAuthor(author))[0]?.liveFileName).toBe(fileName);
    };
    const pending = await ctx.submit(b);
    await check(versionId, "小溪.md");
    await ctx.catalog.rejectVersion(pending.versionId, "修改说明", actor);
    await check(versionId, "小溪.md");
    const withdrawn = await ctx.submit({ ...b, version: "2.0.1" });
    await ctx.catalog.withdrawVersion({ authorId: author, versionId: withdrawn.versionId }, actor);
    await check(versionId, "小溪.md");
    const published = await ctx.submit({ ...b, version: "2.0.2" });
    await ctx.catalog.publishVersion(published.versionId, actor);
    await check(published.versionId, "小溪 夏日.md");
    const detail = await ctx.catalog.findById(resourceId);
    for (const [id, input] of [
      [versionId, a],
      [published.versionId, b],
    ] as const) {
      const { path, content, size, sha256 } = input.files[0]!;
      expect(await ctx.catalog.file(id, path)).toEqual({ path, content });
      expect(detail?.versions.find((v) => v.id === id)?.payload).toMatchObject({ readmePath: path, size, sha256 });
      for (const owner of [undefined, resourceId]) {
        expect(await ctx.catalog.download(id, "visit", owner)).toMatchObject({
          type: "inline",
          fileName: path,
          body: new TextEncoder().encode(content),
        });
      }
    }
    const renamed = await ctx.submit({ ...b, version: "2.1.0", meta: { ...b.meta, title: "夏日向导" }, publish: true });
    await check(renamed.versionId, "小溪 夏日.md");
    await ctx.submit({ ...b, authorId: newId(), meta: { ...b.meta, name: "another" }, publish: true });
    expect((await ctx.catalog.list({ kind: "persona" })).items.map((c) => c.fileName)).toEqual([
      "小溪 夏日.md",
      "小溪 夏日.md",
    ]);
  });

  it("并发投稿由唯一约束裁决，插件仍按作者区分", async () => {
    const attempts = await Promise.allSettled([ctx.submit(skill()), ctx.submit(skill({ authorId: newId() }))]);
    expect(attempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(attempts.find((result) => result.status === "rejected")?.reason).toMatchObject({
      code: "catalog.name_taken",
    });
    const plugin = skill({
      kind: "plugin",
      payload: { delivery: "link", links: [{ platform: "github", url: "https://github.com/example/sample" }] },
      files: [],
    });
    const a = await ctx.submit(plugin);
    const b = await ctx.submit({ ...plugin, authorId: newId() });
    expect(a.resourceId).not.toBe(b.resourceId);
    await expect(ctx.catalog.download(a.versionId, "visitor", a.resourceId)).rejects.toMatchObject({
      code: "catalog.not_downloadable",
    });
  });

  it("点赞数只认配置的那种互动，按它排序；按 ID 取卡片只给公开的", async () => {
    const { resourceId: mining } = await ctx.submit(skill());
    const { resourceId: house } = await ctx.submit(
      skill({ meta: { name: "house", title: "盖房", summary: "盖房子" } }),
    );
    const { resourceId: draft } = await ctx.submit(
      skill({ meta: { name: "draft", title: "草稿", summary: "没公开" }, publish: false }),
    );
    await ctx.catalog.content.setReactionCount(house, "like", 3);
    await ctx.catalog.content.setReactionCount(mining, "favorite", 9); // 收藏数资源不存
    const page = await ctx.catalog.list({ sort: "likes" });
    expect(page.items.map((i) => [i.name, i.likeCount])).toEqual([
      ["house", 3],
      ["mining", 0],
    ]);
    const cards = await ctx.catalog.cardsByIds([mining, draft, "not-an-id"]);
    expect([...cards.keys()]).toEqual([mining]);
    // 作者的合计只算公开的资源
    expect(await ctx.catalog.authorStats(author)).toEqual({ resources: 2, downloads: 0, likes: 3 });
    expect(await ctx.catalog.authorStats(newId())).toEqual({ resources: 0, downloads: 0, likes: 0 });
  });

  it("等审核的版本不出现，也不改动线上的标题；审核通过后才替换", async () => {
    await ctx.submit(skill());
    const { versionId } = await ctx.submit(
      skill({ version: "1.1.0", meta: { name: "mining", title: "挖矿 2", summary: "新简介" }, publish: false }),
    );
    let detail = await ctx.catalog.find("skill", author, "mining");
    expect([detail?.title, detail?.version, detail?.versions.length]).toEqual(["挖矿", "1.0.0", 1]);

    await ctx.catalog.publishVersion(versionId, actor);
    detail = await ctx.catalog.find("skill", author, "mining");
    expect([detail?.title, detail?.version, detail?.versions.length]).toEqual(["挖矿 2", "1.1.0", 2]);
  });

  it("从没公开过的资源不出现", async () => {
    await ctx.submit(skill({ publish: false }));
    expect((await ctx.catalog.list({})).total).toBe(0);
    expect(await ctx.catalog.find("skill", author, "mining")).toBeNull();
  });

  it("版本号必须递增，许可证必须存在", async () => {
    await ctx.submit(skill({ version: "1.2.0" }));
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));
    expect(await code(ctx.submit(skill({ version: "1.10.0" })))).toBe("ok");
    expect(await code(ctx.submit(skill({ version: "1.9.9" })))).toBe("catalog.submission_invalid");
    expect(await code(ctx.submit(skill({ version: "v2" })))).toBe("catalog.submission_invalid");
    expect(await code(ctx.submit(skill({ version: "3.0.0", license: "GPL" })))).toBe("catalog.submission_invalid");
  });

  it("下载：同一访客一天只计一次，没有 CDN 地址时由应用转发内容", async () => {
    await ctx.storage.put("k1", new Uint8Array([1, 2, 3]), { contentType: "application/zip" });
    const { versionId } = await ctx.submit(skill());
    const target = await ctx.catalog.download(versionId, "visitor-a");
    expect(target).toMatchObject({ type: "inline", fileName: "mining-1.0.0.zip" });
    await ctx.catalog.download(versionId, "visitor-a");
    await ctx.catalog.download(versionId, "visitor-b");
    expect((await ctx.catalog.find("skill", author, "mining"))?.downloadCount).toBe(2);
    // 看板的下载量和资源上的计数一致：去重后才计
    expect(ctx.usage.counts).toEqual([
      { metricKey: "catalog.downloads", dimensions: { kind: "skill" } },
      { metricKey: "catalog.downloads", dimensions: { kind: "skill" } },
    ]);
    expect(await ctx.catalog.download("not-an-id", "visitor-a")).toBeNull();
  });

  it("提交和公开都写进发件箱，和数据在同一个事务里", async () => {
    await ctx.submit(skill());
    await ctx.submit(skill({ meta: { name: "house", title: "盖房", summary: "盖房子" }, publish: false }));
    expect(await ctx.events()).toEqual([
      "catalog.version_submitted",
      "catalog.version_published",
      "catalog.version_submitted",
    ]);
    // 校验失败的提交什么都不写
    await ctx.submit(skill({ version: "0.1.0" })).catch(() => {});
    expect(await ctx.events()).toHaveLength(3);
  });

  it("审核：通过、拒绝、撤回都只能作用于待审核的版本，重复处理不报错", async () => {
    const { versionId } = await ctx.submit(skill({ publish: false }));
    const other = newId();
    const code = (p: Promise<unknown>) => p.then(() => "ok").catch((e: unknown) => (isAppError(e) ? e.code : "other"));

    // 有版本在审核时不能再提交新版本
    expect(await code(ctx.submit(skill({ version: "1.1.0", publish: false })))).toBe("catalog.version_pending");
    // 别人的版本当作不存在
    expect(await code(ctx.catalog.withdrawVersion({ versionId, authorId: other }, actor))).toBe(
      "catalog.version_not_found",
    );

    await ctx.catalog.rejectVersion(versionId, "简介写得不清楚", actor);
    await ctx.catalog.rejectVersion(versionId, "简介写得不清楚", actor);
    expect(await code(ctx.catalog.publishVersion(versionId, actor))).toBe("catalog.version_not_pending");
    const [own] = await ctx.catalog.resourcesOfAuthor(author);
    expect(own?.versions.map((v) => [v.status, v.statusReason])).toEqual([["rejected", "简介写得不清楚"]]);

    // 被拒后改了重新提交，再撤回
    const second = await ctx.submit(skill({ version: "1.0.1", publish: false }));
    await ctx.catalog.withdrawVersion({ versionId: second.versionId, authorId: author }, actor);
    const review = await ctx.catalog.versionForReview(second.versionId);
    expect([review?.status, review?.files.length]).toEqual(["withdrawn", 1]);
    expect((await ctx.catalog.list({})).total).toBe(0);
  });

  it("下架、恢复和作者被封禁都会让资源从列表、详情、下载里消失", async () => {
    const { resourceId, versionId } = await ctx.submit(skill());
    const visible = async () =>
      [
        (await ctx.catalog.list({})).total,
        (await ctx.catalog.find("skill", author, "mining")) !== null,
        (await ctx.catalog.file(versionId, "SKILL.md")) !== null,
      ].join();

    expect(await ctx.catalog.content.info(resourceId)).toEqual({
      ownerId: author,
      visible: true,
      summary: "挖矿",
      parent: null,
    });
    await ctx.catalog.content.setTakenDown(resourceId, true);
    expect(await visible()).toBe("0,false,false");
    expect((await ctx.catalog.content.info(resourceId))?.visible).toBe(false);
    expect((await ctx.catalog.listForAdmin({ status: "taken_down" })).total).toBe(1);
    const blocked = await ctx.submit(skill({ version: "2.0.0" })).catch((e: unknown) => e);
    expect(isAppError(blocked) && blocked.code).toBe("catalog.resource_taken_down");
    await ctx.catalog.content.setTakenDown(resourceId, false);
    expect(await visible()).toBe("1,true,true");

    await ctx.catalog.content.setAuthorHidden(author, true);
    expect(await visible()).toBe("0,false,false");
    await ctx.catalog.content.setAuthorHidden(author, false);
    expect(await visible()).toBe("1,true,true");
  });

  it("发新版本用的资源：最近一次提交的内容和文件清单，有版本在审核时说明不能提交", async () => {
    expect(await ctx.catalog.ownResource(author, "skill", "mining")).toBeNull();
    await ctx.submit(skill());
    await ctx.submit(
      skill({ version: "1.1.0", meta: { name: "mining", title: "挖矿 2", summary: "新简介" }, publish: false }),
    );
    const own = await ctx.catalog.ownResource(author, "skill", "mining");
    expect(own).toMatchObject({
      liveVersion: "1.0.0",
      downloadCount: 0,
      latest: { version: "1.1.0", status: "pending_review", title: "挖矿 2", summary: "新简介", license: "MIT" },
      blocked: "这个资源还有一个版本在审核，等它处理完或撤回后再提交",
    });
    expect(own?.latest.files).toEqual([{ path: "SKILL.md", size: 5, sha256: "b".repeat(64) }]);
    const [listed] = await ctx.catalog.resourcesOfAuthor(author);
    expect(listed?.blocked).toBe(own?.blocked);
    // 别人的同名资源不算
    expect(await ctx.catalog.ownResource(newId(), "skill", "mining")).toBeNull();
  });

  it("没公开过的资源恢复后回到草稿", async () => {
    const { resourceId } = await ctx.submit(skill({ publish: false }));
    await ctx.catalog.content.setTakenDown(resourceId, true);
    await ctx.catalog.content.setTakenDown(resourceId, false);
    expect((await ctx.catalog.listForAdmin({})).items.map((r) => r.status)).toEqual(["draft"]);
  });
});
