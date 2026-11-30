import type { Audit } from "@numen/audit";
import type { Catalog } from "@numen/catalog";
import type { EventBus } from "@numen/kernel";
import type { Moderation } from "@numen/moderation";
import type { AppEvents } from "./events";

/**
 * 模块之间靠事件衔接的地方，全站只有这一处。每条订阅只是把一个模块的事件转成另一个模块的公开调用，
 * 两边互不知道对方。处理器都是幂等的（事件至少投递一次）。
 */
export function wireEvents(bus: EventBus<AppEvents>, m: { catalog: Catalog; moderation: Moderation; audit: Audit }) {
  // 审核流水线：提交 → 审核 → 结论回到 catalog
  bus.subscribe("catalog.version_submitted", async ({ payload, occurredAt }) => {
    if (payload.status === "pending_review") await m.moderation.open({ ...payload, submittedAt: occurredAt });
  });
  bus.subscribe("catalog.version_withdrawn", ({ payload }) => m.moderation.withdraw(payload.versionId));
  bus.subscribe("moderation.version_approved", ({ payload, actor }) =>
    m.catalog.publishVersion(payload.versionId, actor),
  );
  bus.subscribe("moderation.version_rejected", ({ payload, actor }) =>
    m.catalog.rejectVersion(payload.versionId, payload.reason, actor),
  );

  // 下架、恢复
  bus.subscribe("moderation.resource_taken_down", ({ payload }) => m.catalog.setTakenDown(payload.resourceId, true));
  bus.subscribe("moderation.resource_restored", ({ payload }) => m.catalog.setTakenDown(payload.resourceId, false));

  // 封禁的人发布的内容一起隐藏，解封后恢复
  bus.subscribe("identity.user_banned", ({ payload }) => m.catalog.setAuthorHidden(payload.userId, true));
  bus.subscribe("identity.user_unbanned", ({ payload }) => m.catalog.setAuthorHidden(payload.userId, false));

  // 所有事件都进操作日志
  bus.subscribeAll((event) => m.audit.record(event));
}
