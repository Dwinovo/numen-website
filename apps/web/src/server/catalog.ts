import "server-only";
import type { ListQuery, ResourceCard, ResourceDetail, ResourceKind } from "@numen/catalog";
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
