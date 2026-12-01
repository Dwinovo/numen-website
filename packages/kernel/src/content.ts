import { AppError } from "./errors";

/**
 * 站上的一条「内容」：资源、评论……用「类型 + ID」指代。
 * 下架、举报、封禁后隐藏这些流程只认这个抽象，不认具体是哪种内容；
 * 加一种新内容（比如以后的帖子），由拥有它的模块实现 ContentProvider，在组装入口登记一下即可。
 */
export interface ContentRef {
  readonly type: string;
  readonly id: string;
}

export interface ContentInfo {
  /** 作者 */
  ownerId: string;
  /** 现在对外可见：已公开、没被下架、作者没被封禁、没被删除 */
  visible: boolean;
  /** 给审核员看的一句话：资源标题、评论开头 */
  summary: string;
  /** 挂在哪条内容下面（评论挂在资源下），顶层内容为空 */
  parent: ContentRef | null;
}

/** 拥有某种内容的模块实现它。方法都要幂等（事件会重投） */
export interface ContentProvider {
  /** 不存在返回 null */
  info(id: string): Promise<ContentInfo | null>;
  /** 下架或恢复 */
  setTakenDown(id: string, takenDown: boolean): Promise<void>;
  /** 作者被封禁时隐藏他的这类内容，解封后恢复 */
  setAuthorHidden(authorId: string, hidden: boolean): Promise<void>;
  /**
   * 某种互动（点赞、收藏……）的数量变了，传来的是当前总数。需要按它排序或展示的内容才实现，
   * 存哪些种类由内容自己决定，不存的忽略即可
   */
  setReactionCount?(id: string, kind: string, count: number): Promise<void>;
}

/**
 * 内容目录：按类型找到对应的实现。别的模块经由它查内容，不直接依赖拥有内容的模块。
 * 组装入口先建目录、再逐个登记（拥有评论的模块自己也要查别的内容，所以登记放在模块建好之后）。
 */
export interface ContentDirectory {
  register(type: string, provider: ContentProvider): void;
  types(): readonly string[];
  /** 类型没登记或内容不存在都返回 null */
  info(ref: ContentRef): Promise<ContentInfo | null>;
  /** 类型没登记抛 not_found */
  provider(type: string): ContentProvider;
  /** 每一种内容都执行一遍（封禁后隐藏作者的全部内容） */
  forAll(fn: (provider: ContentProvider, type: string) => Promise<void>): Promise<void>;
}

export function createContentDirectory(): ContentDirectory {
  const providers = new Map<string, ContentProvider>();
  return {
    register(type, provider) {
      if (providers.has(type)) throw new Error(`内容类型 ${type} 重复登记`);
      providers.set(type, provider);
    },
    types: () => [...providers.keys()],
    info: async (ref) => (await providers.get(ref.type)?.info(ref.id)) ?? null,
    provider(type) {
      const provider = providers.get(type);
      if (!provider) throw new AppError("not_found", "content.type_unknown", "没有这种内容");
      return provider;
    },
    async forAll(fn) {
      await Promise.all([...providers].map(([type, provider]) => fn(provider, type)));
    },
  };
}

/** 内容在 Map、日志里用的键，如 `resource:0190…` */
export const contentKey = (ref: ContentRef) => `${ref.type}:${ref.id}`;
