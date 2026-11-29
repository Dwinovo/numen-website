import { AppError } from "@numen/kernel";
import type { ResourceKind } from "./types";

/** 已注册的资源类型。由组装入口决定注册哪些，catalog 和 publishing 共用同一份。 */
export interface KindRegistry {
  all(): readonly ResourceKind[];
  /** 不存在时抛 not_found */
  get(key: string): ResourceKind;
  byPathSegment(segment: string): ResourceKind | undefined;
}

export function createKindRegistry(kinds: readonly ResourceKind[]): KindRegistry {
  const byKey = new Map<string, ResourceKind>();
  const bySegment = new Map<string, ResourceKind>();
  for (const kind of kinds) {
    if (byKey.has(kind.key)) throw new Error(`资源类型 ${kind.key} 重复注册`);
    if (bySegment.has(kind.pathSegment)) throw new Error(`网址段 ${kind.pathSegment} 被两个资源类型占用`);
    byKey.set(kind.key, kind);
    bySegment.set(kind.pathSegment, kind);
  }
  return {
    all: () => kinds,
    get(key) {
      const kind = byKey.get(key);
      if (!kind) throw new AppError("not_found", "catalog.kind_not_found", "没有这种资源类型");
      return kind;
    },
    byPathSegment: (segment) => bySegment.get(segment),
  };
}
