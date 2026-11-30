import "server-only";
import { CONTENT_TYPES } from "@numen/composition/content";
import { type ContentRef, contentKey } from "@numen/kernel";
import { container } from "./container";
import { kindByKey } from "./kinds";

/**
 * 站内各种内容在网页上的地址。地址怎么拼是网页的事，模块不管；
 * 每种内容一个解析函数，一次处理一批，加一种内容就加一项。
 */
type Resolver = (ids: readonly string[]) => Promise<Map<string, string>>;

const RESOLVERS: Record<string, Resolver> = {
  async [CONTENT_TYPES.resource](ids) {
    const { catalog, identity } = container();
    const refs = await catalog.refsByIds(ids);
    const authors = await identity.accounts.authorsByIds(
      [...refs.values()].map((r) => r.authorId),
      { includeBanned: true },
    );
    const out = new Map<string, string>();
    for (const r of refs.values()) {
      const kind = kindByKey(r.kind);
      const author = authors.get(r.authorId);
      if (kind && author) {
        out.set(r.id, `/${kind.pathSegment}/${encodeURIComponent(author.username)}/${encodeURIComponent(r.name)}`);
      }
    }
    return out;
  },

  // 评论的地址是它所在内容的地址加上锚点
  async [CONTENT_TYPES.comment](ids) {
    const { contents } = container();
    const infos = await Promise.all(
      ids.map(async (id) => [id, await contents.info({ type: CONTENT_TYPES.comment, id })] as const),
    );
    const parents = infos.flatMap(([, info]) => (info?.parent ? [info.parent] : []));
    const parentHrefs = await contentHrefs(parents);
    const out = new Map<string, string>();
    for (const [id, info] of infos) {
      const parent = info?.parent ? parentHrefs.get(contentKey(info.parent)) : undefined;
      if (parent) out.set(id, `${parent}#comment-${id}`);
    }
    return out;
  },
};

/** 一批内容的网页地址，键是 contentKey；找不到地址的不在结果里 */
export async function contentHrefs(refs: readonly ContentRef[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const types = [...new Set(refs.map((r) => r.type))];
  await Promise.all(
    types.map(async (type) => {
      const resolve = RESOLVERS[type];
      if (!resolve) return;
      const hrefs = await resolve(refs.filter((r) => r.type === type).map((r) => r.id));
      for (const [id, href] of hrefs) out.set(contentKey({ type, id }), href);
    }),
  );
  return out;
}
