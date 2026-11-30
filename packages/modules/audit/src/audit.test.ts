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
    const ban = createEvent("identity.user_banned", { userId: newId() }, { userId: admin, ip: "10.0.0.1" });
    await audit.record(ban);
    await audit.record(ban);
    await audit.record(createEvent("moderation.resource_taken_down", { resourceId }, { userId: admin, ip: null }));
    await audit.record(createEvent("catalog.version_submitted", { resourceId }, SYSTEM_ACTOR));

    const types = async (q: Parameters<typeof audit.query>[0]) =>
      (await audit.query(q, { userId: admin, ip: null })).items.map((e) => e.type);
    expect(await types({})).toHaveLength(3);
    expect(await types({ type: "identity" })).toEqual(["identity.user_banned"]);
    expect(await types({ type: "moderation.resource_taken_down" })).toEqual(["moderation.resource_taken_down"]);
    expect((await types({ q: resourceId })).sort()).toEqual([
      "catalog.version_submitted",
      "moderation.resource_taken_down",
    ]);
    expect(await types({ actorId: admin })).toHaveLength(2);

    const denied = await audit.query({}, { userId: newId(), ip: null }).catch((e: unknown) => e);
    expect(denied).toBeInstanceOf(AppError);
  });
});
