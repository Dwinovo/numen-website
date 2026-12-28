import { PGlite } from "@electric-sql/pglite";
import { AppError, createEvent, newId, SYSTEM_ACTOR } from "@numen/kernel";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { describe, expect, it } from "vitest";
import { createAudit } from "./audit";
import { auditMigrations } from "./migrations";

describe("audit", () => {
  it("按事件 ID 去重，能按模块、操作人和内容查询，查询要权限", async () => {
    const db = drizzle({ client: new PGlite() });
    await migrate(db, { migrationsFolder: auditMigrations.folder });
    const admin = newId();
    const audit = createAudit({
      db,
      authz: {
        async require(userId) {
          if (userId !== admin) throw new AppError("forbidden", "identity.forbidden", "没有权限");
        },
      },
    });
    const resourceId = newId();
    const client = { ip: "10.0.0.1", port: 52011, userAgent: "Mozilla/5.0" };
    const ban = createEvent("identity.user_banned", { userId: newId() }, { userId: admin, client });
    await audit.record(ban);
    await audit.record(ban);
    await audit.record(createEvent("moderation.resource_taken_down", { resourceId }, { userId: admin, client: null }));
    await audit.record(createEvent("catalog.version_submitted", { resourceId }, SYSTEM_ACTOR));

    const types = async (q: Parameters<typeof audit.query>[0]) =>
      (await audit.query(q, { userId: admin, client: null })).items.map((e) => e.type);
    expect(await types({})).toHaveLength(3);
    expect(await types({ type: "identity" })).toEqual(["identity.user_banned"]);
    expect(await types({ type: "moderation.resource_taken_down" })).toEqual(["moderation.resource_taken_down"]);
    expect((await types({ q: resourceId })).sort()).toEqual([
      "catalog.version_submitted",
      "moderation.resource_taken_down",
    ]);
    expect(await types({ actorId: admin })).toHaveLength(2);
    const [fromIp, ...others] = (await audit.query({ ip: "10.0.0.1" }, SYSTEM_ACTOR)).items;
    expect(others).toEqual([]);
    expect(fromIp).toMatchObject({
      type: "identity.user_banned",
      ip: "10.0.0.1",
      port: 52011,
      userAgent: "Mozilla/5.0",
    });

    const denied = await audit.query({}, { userId: newId(), client: null }).catch((e: unknown) => e);
    expect(denied).toBeInstanceOf(AppError);
  });
});

describe("audit.history", () => {
  it("按发生时间从早到晚分批读出全部事件，还原成领域事件", async () => {
    const db = drizzle({ client: new PGlite() });
    await migrate(db, { migrationsFolder: auditMigrations.folder });
    const audit = createAudit({ db, authz: { async require() {} } });
    const client = { ip: "10.0.0.1", port: 1, userAgent: "UA" };
    const times = ["2026-01-03", "2026-01-01", "2026-01-02", "2026-01-02"];
    const events = times.map((t, i) =>
      createEvent(`m.e${i}`, { i }, { userId: null, client }, new Date(`${t}T00:00:00Z`)),
    );
    for (const e of events) await audit.record(e);

    const seen = [];
    for await (const e of audit.history(2)) seen.push(e);
    expect(seen.map((e) => e.occurredAt.toISOString().slice(0, 10))).toEqual([
      "2026-01-01",
      "2026-01-02",
      "2026-01-02",
      "2026-01-03",
    ]);
    expect(seen[0]).toEqual(events[1]);
  });
});
