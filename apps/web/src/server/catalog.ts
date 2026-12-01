import "server-only";
import type { ListQuery, ResourceCard, ResourceDetail, ResourceKind } from "@numen/catalog";
import { CONTENT_TYPES, FAVORITE_REACTION } from "@numen/composition/content";
import type { AuthorSummary } from "@numen/identity";
import { container } from "./container";

/**
 * 页面用的资源查询：catalog 只认作者 ID，这里向 identity 批量补上作者名，拼成页面要的样子。
 * 这是应用层的组合查询，两个模块互相不知道对方。
 */

export type Card = ResourceCard & { author: AuthorSummary | null };
export type Detail = ResourceDetail & { author: AuthorSummary };

async function withAuthors(cards: ResourceCard[]): Promise<Card[]> {
  const authors = await container().identity.accounts.authorsByIds(cards.map((c) => c.authorId));
  return cards.map((c) => ({ ...c, author: authors.get(c.authorId) ?? null }));
}

export async function listResources(query: ListQuery) {
  const page = await container().catalog.list(query);
  return { ...page, items: await withAuthors(page.items) };
}

/**
 * 某人收藏的资源，最近收藏的在前。收藏记录在 engagement，卡片在 catalog；
 * 已下架、作者被封的资源不显示（也不占名额之外的位置，所以这一页可能比 limit 少）
 */
export async function favoritesOf(userId: string, limit: number) {
  const { engagement, catalog } = container();
  const page = await engagement.reactions.reactedBy({ userId, kind: FAVORITE_REACTION, limit });
  const ids = page.items.filter((i) => i.target.type === CONTENT_TYPES.resource).map((i) => i.target.id);
  const cards = await catalog.cardsByIds(ids);
  const ordered = ids.flatMap((id) => cards.get(id) ?? []);
  return { items: await withAuthors(ordered), more: page.nextCursor !== null };
}

/** /技能/作者/短名 → 详情；作者不存在、被封禁或资源未公开都返回 null */
export async function findResource(kind: ResourceKind, username: string, name: string): Promise<Detail | null> {
  const { identity, catalog } = container();
  const profile = await identity.accounts.profileByUsername(username);
  if (!profile) return null;
  const detail = await catalog.find(kind.key, profile.userId, name);
  if (!detail) return null;
  return {
    ...detail,
    author: {
      userId: profile.userId,
      username: profile.username,
      displayName: profile.displayName,
      official: profile.official,
    },
  };
}

/** 给出类型时只返回适用于该类型的标签 */
export const listTags = (kindKey?: string) => container().catalog.tags(kindKey);
