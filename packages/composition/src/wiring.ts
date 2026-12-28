import type { Analytics } from "@numen/analytics";
import type { Audit } from "@numen/audit";
import type { Catalog } from "@numen/catalog";
import type { Engagement } from "@numen/engagement";
import type { IdentityModule } from "@numen/identity";
import type { ContentDirectory, EventBus } from "@numen/kernel";
import type { Moderation } from "@numen/moderation";
import type { Inbox } from "@numen/notification";
import type { AppEvents } from "./events";
import { NOTICE_EVENT_TYPES, noticesFor } from "./notices";

/**
 * 模块之间靠事件衔接的地方，全站只有这一处。每条订阅只是把一个模块的事件转成另一个模块的公开调用，
 * 两边互不知道对方。处理器都是幂等的（事件至少投递一次）。
 * 下架和封禁按内容目录分派：加一种新内容只要在目录里登记，这里不用改。
 */
export function wireEvents(
  bus: EventBus<AppEvents>,
  m: {
    catalog: Catalog;
    moderation: Moderation;
    engagement: Engagement;
    identity: IdentityModule;
    inbox: Inbox;
    audit: Audit;
    analytics: Analytics;
    contents: ContentDirectory;
  },
) {
  const { review } = m.moderation;

  // 版本审核：提交 → 审核 → 结论回到 catalog
  bus.subscribe("catalog.version_submitted", async ({ payload, occurredAt }) => {
    if (payload.status === "pending_review") await review.open({ ...payload, submittedAt: occurredAt });
  });
  bus.subscribe("catalog.version_withdrawn", ({ payload }) => review.withdraw(payload.versionId));
  bus.subscribe("moderation.version_approved", ({ payload, actor }) =>
    m.catalog.publishVersion(payload.versionId, actor),
  );
  bus.subscribe("moderation.version_rejected", ({ payload, actor }) =>
    m.catalog.rejectVersion(payload.versionId, payload.reason, actor),
  );

  // 下架、恢复：交给拥有这种内容的模块
  bus.subscribe("moderation.content_taken_down", ({ payload: { target } }) =>
    m.contents.provider(target.type).setTakenDown(target.id, true),
  );
  bus.subscribe("moderation.content_restored", ({ payload: { target } }) =>
    m.contents.provider(target.type).setTakenDown(target.id, false),
  );

  // 封禁的人发布的所有内容一起隐藏，解封后恢复
  bus.subscribe("identity.user_banned", ({ payload }) =>
    m.contents.forAll((provider) => provider.setAuthorHidden(payload.userId, true)),
  );
  bus.subscribe("identity.user_unbanned", ({ payload }) =>
    m.contents.forAll((provider) => provider.setAuthorHidden(payload.userId, false)),
  );

  // 点赞、收藏的数量变了：现数一遍交给拥有内容的模块（需要的才存，比如资源按点赞数排序）。
  // 不用事件里的增减量，重投或乱序都会收敛到正确的数
  bus.subscribe("engagement.reaction_changed", async ({ payload: { target, kind } }) => {
    const provider = m.contents.provider(target.type);
    if (!provider.setReactionCount) return;
    await provider.setReactionCount(target.id, kind, await m.engagement.reactions.count(target, kind));
  });

  // 站内通知：按规则把事件转成发给相关的人的通知（规则见 notices.ts），模块们不知道通知的存在
  const ctx = { contents: m.contents, authors: (ids: readonly string[]) => m.identity.accounts.authorsByIds(ids) };
  for (const type of NOTICE_EVENT_TYPES) {
    bus.subscribe(type, async (event) => m.inbox.deliver(event.id, await noticesFor(event, ctx)));
  }

  // 所有事件都进操作日志
  bus.subscribeAll((event) => m.audit.record(event));
  bus.subscribeAll((event) => m.analytics.record(event));
}
