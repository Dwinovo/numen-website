import { PGlite } from "@electric-sql/pglite";
import { AppError, SYSTEM_ACTOR } from "@numen/kernel";
import { MemoryObjectStorage, RecordingUsageCounter } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { describe, expect, it } from "vitest";
import { outbox } from "./db/schema";
import { releasesMigrations } from "./migrations";
import { createReleases, type PublishInput, uploadKey } from "./releases";

const COMMIT = "f".repeat(40);
/** 最小的「jar」：zip 本地文件头加一点内容 */
const jar = (text: string) => new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode(text)]);

async function setup() {
  const db = drizzle({ client: new PGlite() });
  await migrate(db, { migrationsFolder: releasesMigrations.folder });
  const storage = new MemoryObjectStorage();
  const usage = new RecordingUsageCounter();
  const releases = createReleases({
    db,
    storage,
    uploads: { uploadUrl: (key, ttl) => `https://upload.test/${key}?ttl=${ttl}` },
    artifact: "numen",
    usage,
  });
  /** 像发版工作流一样：申请上传地址，把文件放进去，再登记 */
  async function ship(input: Omit<PublishInput, "files" | "source">, jars: Record<string, Uint8Array>) {
    const slots = releases.createUploads({ mc: input.mc, loaders: Object.keys(jars) });
    for (const slot of slots) {
      await storage.put(uploadKey(slot.uploadId), jars[slot.loader]!, { contentType: "application/octet-stream" });
    }
    return releases.publish(
      { ...input, source: "test", files: slots.map((s) => ({ loader: s.loader, uploadId: s.uploadId })) },
      SYSTEM_ACTOR,
    );
  }
  return { db, storage, releases, ship, usage };
}

const target = {
  mc: "1.21.1",
  version: "0.1.8",
  channel: "beta" as const,
  commit: COMMIT,
  changelog: "### 修复\n\n- x",
};

describe("releases", () => {
  it("登记：网站自己算大小和哈希、统一命名放到正式位置，清掉上传的临时文件", async () => {
    const { storage, releases, ship } = await setup();
    const slots = releases.createUploads({ mc: "1.21.1", loaders: ["neoforge"] });
    expect(slots[0]?.putUrl).toMatch(/^https:\/\/upload\.test\/incoming\/.+\?ttl=3600$/);

    const { created, release } = await ship(target, { neoforge: jar("n"), fabric: jar("fab") });
    expect(created).toBe(true);
    expect(release).toMatchObject({ mc: "1.21.1", label: "0.1.8-beta", commit: COMMIT });
    expect(release.files.map((f) => [f.loader, f.name, f.objectKey, f.size])).toEqual([
      ["fabric", "numen-fabric-1.21.1-0.1.8-beta.jar", "mod/1.21.1/0.1.8-beta/numen-fabric-1.21.1-0.1.8-beta.jar", 7],
      [
        "neoforge",
        "numen-neoforge-1.21.1-0.1.8-beta.jar",
        "mod/1.21.1/0.1.8-beta/numen-neoforge-1.21.1-0.1.8-beta.jar",
        5,
      ],
    ]);
    expect(release.files[0]?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect([...storage.objects.keys()].filter((k) => k.startsWith("incoming/"))).toEqual([]);
    expect(storage.objects.get(release.files[0]!.objectKey)?.contentType).toBe("application/java-archive");
  });

  it("同样的内容重跑什么也不变；换了文件、提交都拒绝", async () => {
    const { db, ship } = await setup();
    await ship(target, { neoforge: jar("n") });
    expect((await ship(target, { neoforge: jar("n") })).created).toBe(false);

    const err = (p: Promise<unknown>) =>
      p.then(
        () => null,
        (e: AppError) => [e.kind, e.code],
      );
    expect(await err(ship(target, { neoforge: jar("changed") }))).toEqual(["conflict", "releases.file_changed"]);
    expect(await err(ship({ ...target, commit: "e".repeat(40) }, { neoforge: jar("n") }))).toEqual([
      "conflict",
      "releases.commit_changed",
    ]);
    // 补上另一个加载器可以
    expect((await ship(target, { neoforge: jar("n"), fabric: jar("f") })).created).toBe(true);
    expect((await db.select().from(outbox)).map((e) => e.type)).toEqual([
      "releases.published",
      "releases.loaders_added",
    ]);
  });

  it("没传上来的、不是 jar 的、格式不对的都不收", async () => {
    const { releases, ship } = await setup();
    const err = (p: Promise<unknown>) =>
      p.then(
        () => null,
        (e: AppError) => e.code,
      );
    expect(
      await err(
        releases.publish({ ...target, source: "t", files: [{ loader: "fabric", uploadId: "x" }] }, SYSTEM_ACTOR),
      ),
    ).toBe("releases.upload_missing");
    expect(await err(ship(target, { fabric: new TextEncoder().encode("hello") }))).toBe("releases.not_a_jar");
    expect(await err(ship({ ...target, version: "0.1.8-beta" }, { fabric: jar("f") }))).toBe(
      "releases.version_invalid",
    );
    expect(() => releases.createUploads({ mc: "1.21.1", loaders: ["Fabric"] })).toThrow(AppError);
    expect(() => releases.createUploads({ mc: "latest", loaders: ["fabric"] })).toThrow(AppError);
  });

  it("下载页的顺序：MC 版本、版本号从新到旧，同一版本号稳定的渠道在前；撤回的不列、文件删掉、不能再发", async () => {
    const { storage, releases, ship, usage } = await setup();
    await ship({ ...target, mc: "1.20.1" }, { forge: jar("a") });
    await ship({ ...target, mc: "26.4.1" }, { fabric: jar("b") });
    await ship({ ...target, mc: "1.21.11" }, { fabric: jar("c") });
    await ship({ ...target, version: "0.1.8", channel: "release" }, { fabric: jar("d") });
    await ship({ ...target, version: "0.1.10", channel: "alpha" }, { fabric: jar("e") });
    expect((await releases.list()).map((r) => `${r.mc} ${r.label}`)).toEqual([
      "26.4.1 0.1.8-beta",
      "1.21.11 0.1.8-beta",
      "1.21.1 0.1.10-alpha",
      "1.21.1 0.1.8",
      "1.20.1 0.1.8-beta",
    ]);

    const before = storage.objects.size;
    const { removedUrls } = await releases.withdraw(
      { mc: "1.20.1", version: "0.1.8", channel: "beta" },
      "崩溃",
      SYSTEM_ACTOR,
    );
    expect(removedUrls).toEqual([]); // 测试的存储没有公开地址
    expect(storage.objects.size).toBe(before - 1);
    expect((await releases.list()).some((r) => r.mc === "1.20.1")).toBe(false);
    expect(await releases.download("mod/1.20.1/0.1.8-beta/numen-forge-1.20.1-0.1.8-beta.jar", "v")).toBeNull();
    const again = await ship({ ...target, mc: "1.20.1" }, { forge: jar("a") }).catch((e: AppError) => e.code);
    expect(again).toBe("releases.withdrawn");
    const key = "mod/26.4.1/0.1.8-beta/numen-fabric-26.4.1-0.1.8-beta.jar";
    expect(await releases.download(key, "visitor-a")).toMatchObject({
      type: "inline",
      fileName: "numen-fabric-26.4.1-0.1.8-beta.jar",
    });
    // 每次下载都交给计数，按文件和访客去重
    expect(usage.counts.at(-1)).toEqual({
      metricKey: "releases.downloads",
      dimensions: { mc: "26.4.1", loader: "fabric", channel: "beta" },
      unique: `${key}\nvisitor-a`,
    });
    expect(usage.counts).toHaveLength(1);
  });

  it("jar 和提交都没变、只有更新日志不同：更正日志；jar 或提交也变了就拒绝，日志不动", async () => {
    const { db, releases, ship } = await setup();
    await ship(target, { neoforge: jar("n") });
    const fixed = { ...target, changelog: "### 修复\n\n- 改正的" };
    const { created, release } = await ship(fixed, { neoforge: jar("n") });
    expect(created).toBe(false);
    expect(release.changelog).toBe(fixed.changelog);
    expect((await db.select().from(outbox)).map((e) => e.type)).toEqual([
      "releases.published",
      "releases.changelog_edited",
    ]);

    const code = (p: Promise<unknown>) =>
      p.then(
        () => null,
        (e: AppError) => e.code,
      );
    expect(await code(ship({ ...target, changelog: "### 别的" }, { neoforge: jar("changed") }))).toBe(
      "releases.file_changed",
    );
    expect(await code(ship({ ...target, commit: "e".repeat(40), changelog: "### 别的" }, { neoforge: jar("n") }))).toBe(
      "releases.commit_changed",
    );
    expect((await releases.list())[0]?.changelog).toBe(fixed.changelog);
  });

  it("运维改写更新日志：文件不动、记进操作日志，之后按新日志重跑也不算变化；撤回的、空的不改", async () => {
    const { db, releases, ship } = await setup();
    const { release } = await ship(target, { neoforge: jar("n") });
    const edited = "### 新增\n\n- 人工写的";
    expect(await releases.editChangelog(target, edited, SYSTEM_ACTOR)).toEqual({ changed: true });
    expect(await releases.editChangelog(target, edited, SYSTEM_ACTOR)).toEqual({ changed: false });
    const [after] = await releases.list();
    expect(after).toMatchObject({ changelog: edited, files: release.files });
    expect((await db.select().from(outbox)).map((e) => e.type)).toEqual([
      "releases.published",
      "releases.changelog_edited",
    ]);
    expect((await ship({ ...target, changelog: edited }, { neoforge: jar("n") })).created).toBe(false);

    const code = (p: Promise<unknown>) =>
      p.then(
        () => null,
        (e: AppError) => e.code,
      );
    expect(await code(releases.editChangelog(target, "  ", SYSTEM_ACTOR))).toBe("releases.changelog_empty");
    expect(await code(releases.editChangelog({ ...target, mc: "1.20.1" }, edited, SYSTEM_ACTOR))).toBe(
      "releases.not_found",
    );
    await releases.withdraw(target, "测试", SYSTEM_ACTOR);
    expect(await code(releases.editChangelog(target, "### 修复\n\n- y", SYSTEM_ACTOR))).toBe("releases.withdrawn");
  });

  it("16 个 MC 版本同时发布互不影响", async () => {
    const { releases, ship } = await setup();
    const mcs = Array.from({ length: 16 }, (_, i) => `1.${i + 5}.1`);
    const results = await Promise.all(
      mcs.map((mc) => ship({ ...target, mc }, { neoforge: jar(`n${mc}`), fabric: jar(`f${mc}`) })),
    );
    expect(results.every((r) => r.created)).toBe(true);
    expect((await releases.list()).flatMap((r) => r.files)).toHaveLength(32);
  });
});
