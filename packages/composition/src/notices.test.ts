import { type Actor, type ContentInfo, createContentDirectory, createEvent, newId } from "@numen/kernel";
import { describe, expect, it } from "vitest";
import { CONTENT_TYPES, NOTICE_KINDS, type NoticeKind } from "./content";
import { type NoticeContext, noticesFor } from "./notices";

const author = newId();
const reviewer = newId();
const commenter = newId();
const act = (userId: string | null): Actor => ({ userId, client: null });

function context() {
  const infos = new Map<string, ContentInfo>();
  const contents = createContentDirectory();
  const provider = (type: string) => ({
    info: async (id: string) => infos.get(`${type}:${id}`) ?? null,
    setTakenDown: async () => {},
    setAuthorHidden: async () => {},
  });
  contents.register(CONTENT_TYPES.resource, provider(CONTENT_TYPES.resource));
  contents.register(CONTENT_TYPES.comment, provider(CONTENT_TYPES.comment));
  const add = (type: string, info: Partial<ContentInfo> & { ownerId: string; summary: string }) => {
    const id = newId();
    infos.set(`${type}:${id}`, { visible: true, parent: null, ...info });
    return { type, id };
  };
  const ctx: NoticeContext = {
    contents,
    authors: async (ids) =>
      new Map(ids.map((id) => [id, { userId: id, username: "u", displayName: "小明", official: false }])),
  };
  return { ctx, add };
}

// 一句话和引出来的原文连起来比
const render = (n: { kind: string; params: Record<string, string> }) => {
  const kind: NoticeKind = NOTICE_KINDS[n.kind as keyof typeof NOTICE_KINDS];
  const quote = kind.quote?.(n.params);
  return quote ? `${kind.text(n.params)}：${quote}` : kind.text(n.params);
};

describe("notice rules", () => {
  it("tells the author about review results, with the reason when rejected", async () => {
    const { ctx, add } = context();
    const resource = add(CONTENT_TYPES.resource, { ownerId: author, summary: "挖矿" });
    const approved = await noticesFor(
      createEvent(
        "moderation.version_approved",
        { caseId: newId(), versionId: newId(), resourceId: resource.id },
        act(reviewer),
      ),
      ctx,
    );
    expect(approved.map((n) => [n.recipientId, render(n), n.subject])).toEqual([
      [author, "「挖矿」的新版本通过审核，已经公开", resource],
    ]);
    const rejected = await noticesFor(
      createEvent(
        "moderation.version_rejected",
        { caseId: newId(), versionId: newId(), resourceId: resource.id, reason: "缺少说明", automatic: false },
        act(reviewer),
      ),
      ctx,
    );
    expect(rejected.map(render)).toEqual(["「挖矿」的新版本没有通过审核：缺少说明"]);
  });

  it("notifies the resource author about comments and the parent author about replies, never yourself", async () => {
    const { ctx, add } = context();
    const resource = add(CONTENT_TYPES.resource, { ownerId: author, summary: "挖矿" });
    const top = add(CONTENT_TYPES.comment, { ownerId: commenter, summary: "很好用", parent: resource });
    const created = (commentId: string, replyTo: { parent: string; to: string } | null, by: string) =>
      createEvent(
        "engagement.comment_created",
        { commentId, target: resource, parentId: replyTo?.parent ?? null, replyToId: replyTo?.to ?? null },
        act(by),
      );

    const onResource = await noticesFor(created(top.id, null, commenter), ctx);
    expect(onResource.map((n) => [n.recipientId, render(n)])).toEqual([[author, "小明 评论了「挖矿」：很好用"]]);

    const reply = add(CONTENT_TYPES.comment, { ownerId: author, summary: "谢谢", parent: resource });
    const replied = await noticesFor(created(reply.id, { parent: top.id, to: top.id }, author), ctx);
    expect(replied.map((n) => [n.recipientId, render(n), n.subject])).toEqual([
      [commenter, "小明 回复了你：谢谢", reply],
    ]);

    // 楼里回复别人的回复：只通知被回复的那个人，不通知楼主
    const third = newId();
    const deep = add(CONTENT_TYPES.comment, { ownerId: third, summary: "+1", parent: resource });
    const nested = await noticesFor(created(deep.id, { parent: top.id, to: reply.id }, third), ctx);
    expect(nested.map((n) => [n.recipientId, render(n)])).toEqual([[author, "小明 回复了你：+1"]]);

    // 作者在自己的资源下发评论，不通知自己
    const own = add(CONTENT_TYPES.comment, { ownerId: author, summary: "更新了", parent: resource });
    expect(await noticesFor(created(own.id, null, author), ctx)).toEqual([]);
  });

  it("produces nothing for events without a rule", async () => {
    const { ctx } = context();
    expect(await noticesFor(createEvent("identity.signed_in", { userId: author }, act(author)), ctx)).toEqual([]);
  });
});
