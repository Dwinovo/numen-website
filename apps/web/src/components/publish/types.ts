import type { FieldRule, PackageLimits, ResourceKind } from "@numen/catalog";

/**
 * 发布表单需要知道的资源类型信息。类型定义里有函数（内容检查），不能直接传给浏览器，
 * 这里只取能序列化的部分；表单完全按这些声明渲染，不认具体类型。
 */
interface FormKindBase {
  key: string;
  label: string;
  pathSegment: string;
  description: string;
  fields: { name: FieldRule; title: FieldRule; summary: FieldRule };
}

export type FormKind =
  | (FormKindBase & { delivery: "package"; limits: PackageLimits })
  | (FormKindBase & {
      delivery: "link";
      platforms: { key: string; label: string; hosts: readonly string[] }[];
      maxLinks: number;
    });

export function toFormKind(kind: ResourceKind): FormKind {
  const base = {
    key: kind.key,
    label: kind.label,
    pathSegment: kind.pathSegment,
    description: kind.description,
    fields: kind.fields,
  };
  return kind.delivery === "package"
    ? { ...base, delivery: "package", limits: kind.limits }
    : {
        ...base,
        delivery: "link",
        platforms: kind.platforms.map((p) => ({ key: p.key, label: p.label, hosts: p.hosts })),
        maxLinks: kind.maxLinks,
      };
}

export interface Option {
  key: string;
  label: string;
}

/** 发布接口的返回 */
export interface PublishResult {
  resourceId: string;
  versionId: string;
  name: string;
  status: "published" | "pending_review";
}
