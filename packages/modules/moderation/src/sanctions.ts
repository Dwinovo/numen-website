import type { Db, Tx } from "@numen/db-kit";
import { type Actor, AppError, type ContentDirectory, type ContentRef, contentKey, isId, newId } from "@numen/kernel";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { type Context, cleanReason } from "./context";
import { sanction } from "./db/schema";
import { moderationPermissions as perms } from "./permissions";

export type SanctionAction = "takedown" | "restore";

export interface SanctionRecord {
  action: SanctionAction;
  reason: string;
  actorId: string | null;
  createdAt: Date;
}

/**
 * 下架和恢复。对象是任意一种内容（资源、评论……），这里只记录并发事件，
 * 内容的状态由拥有它的模块收到事件后自己改。
 */
export function createSanctions(ctx: Context, contents: ContentDirectory) {
  const { db, clock, emit, authorize } = ctx;

  async function assertExists(target: ContentRef) {
    if (!isId(target.id) || !(await contents.info(target))) {
      throw new AppError("not_found", "moderation.content_not_found", "内容不存在");
    }
  }

  /** 在调用方的事务里记下一次下架或恢复并发事件（处理举报时和举报状态一起提交） */
  async function applyInTx(tx: Db | Tx, target: ContentRef, action: SanctionAction, reason: string, actor: Actor) {
    await tx.insert(sanction).values({
      id: newId(),
      targetType: target.type,
      targetId: target.id,
      action,
      reason,
      actorId: actor.userId,
      createdAt: clock.now(),
    });
    const payload = { target: { type: target.type, id: target.id }, reason };
    await emit(
      tx,
      actor,
      action === "takedown"
        ? { type: "moderation.content_taken_down", payload }
        : { type: "moderation.content_restored", payload },
    );
  }

  async function apply(input: { target: ContentRef; reason: string }, actor: Actor, action: SanctionAction) {
    await authorize(actor, perms.contentTakedown.key);
    const reason = cleanReason(input.reason, true);
    await assertExists(input.target);
    await db.transaction((tx) => applyInTx(tx, input.target, action, reason, actor));
  }

  return {
    /** 下架（必须写原因） */
    takeDown: (input: { target: ContentRef; reason: string }, actor: Actor) => apply(input, actor, "takedown"),

    restore: (input: { target: ContentRef; reason: string }, actor: Actor) => apply(input, actor, "restore"),

    /** 内容的下架、恢复记录，最近的在前。键是 contentKey */
    async history(targets: readonly ContentRef[], actor: Actor): Promise<Map<string, SanctionRecord[]>> {
      await authorize(actor, perms.contentTakedown.key);
      const map = new Map<string, SanctionRecord[]>();
      const valid = targets.filter((t) => isId(t.id));
      if (valid.length === 0) return map;
      const rows = await db
        .select()
        .from(sanction)
        .where(
          or(
            ...[...new Set(valid.map((t) => t.type))].map((type) =>
              and(
                eq(sanction.targetType, type),
                inArray(
                  sanction.targetId,
                  valid.filter((t) => t.type === type).map((t) => t.id),
                ),
              ),
            ),
          ),
        )
        .orderBy(desc(sanction.createdAt));
      for (const { targetType, targetId, action, reason, actorId, createdAt } of rows) {
        const key = contentKey({ type: targetType, id: targetId });
        map.set(key, [...(map.get(key) ?? []), { action, reason, actorId, createdAt }]);
      }
      return map;
    },

    /** 给举报处理用：在同一个事务里下架 */
    applyInTx,
    assertExists,
  };
}

export type Sanctions = ReturnType<typeof createSanctions>;
