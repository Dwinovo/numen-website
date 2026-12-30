import "server-only";
import { AppError, type ErrorKind, isAppError, isId, newId } from "@numen/kernel";
import { z } from "zod";
import { resourceHref } from "../components/catalog/format";
import { type Card, listResources } from "./catalog";
import { privateResponse } from "./community";
import { container } from "./container";
import { STATUS, visitorFingerprint } from "./http";
import { kindByKey } from "./kinds";

// HTTP v1 的错误码独立于模块内部的命名。OAuth 端点由授权服务按协议响应。
const codes: Record<string, string> = {
  "identity.login_required": "login_required",
  "identity.invalid_token": "invalid_token",
  "identity.insufficient_scope": "insufficient_scope",
  "identity.account_restricted": "account_restricted",
  "catalog.not_downloadable": "not_downloadable",
  "catalog.version_not_found": "version_unavailable",
  "catalog.resource_not_found": "resource_unavailable",
};
const byKind: Partial<Record<ErrorKind, string>> = {
  invalid: "invalid_request",
  unavailable: "temporarily_unavailable",
  rate_limited: "rate_limited",
};
const invalid = () => new AppError("invalid", "v1.invalid", "请求参数不正确");
const missing = () => new AppError("not_found", "catalog.resource_not_found", "资源不可用");

function failure(error: unknown) {
  const requestId = newId();
  if (isAppError(error)) {
    const code = codes[error.code] ?? byKind[error.kind];
    if (code) {
      const headers = new Headers();
      if (error.kind === "rate_limited") headers.set("Retry-After", String(error.details?.retryAfterSeconds ?? 60));
      if (error.kind === "unauthorized") headers.set("WWW-Authenticate", 'Bearer realm="numen"');
      return Response.json(
        { error: { code, message: error.message, requestId } },
        { status: STATUS[error.kind], headers },
      );
    }
  }
  console.error("[api/v1]", requestId, error);
  return Response.json({ error: { code: "internal_error", message: "服务出错了", requestId } }, { status: 500 });
}

export function endpoint<P extends Record<string, string> = Record<string, never>>(
  handle: (request: Request, params: P) => Promise<unknown>,
) {
  return async (request: Request, context: { params: Promise<P> }) => {
    try {
      const limit = await container().rateLimiter.consume(`api:v1:${visitorFingerprint(request)}`, {
        limit: 180,
        windowSeconds: 60,
      });
      if (!limit.allowed)
        throw new AppError("rate_limited", "v1.rate_limited", "请求过于频繁", {
          retryAfterSeconds: limit.retryAfterSeconds,
        });
      const params = await context.params;
      if (Object.values(params ?? {}).some((id) => !isId(id))) throw invalid();
      const result = await handle(request, params);
      return privateResponse(result instanceof Response ? result : Response.json(result));
    } catch (error) {
      return privateResponse(failure(error));
    }
  };
}

const number = (max: number) =>
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.int().max(max));
const listQuery = z.object({
  kind: z
    .string()
    .refine((key) => !!kindByKey(key))
    .optional(),
  q: z.string().trim().max(80).optional(),
  sort: z.enum(["recent", "downloads", "likes"]).default("recent"),
  page: number(10000).default(1),
  pageSize: number(48).default(24),
});

const absolute = (path: string) => new URL(path, container().env.SITE_URL).href;

// 只投影契约允许的字段，避免把内部存储键、原始文件或作者私有信息带出去。
function card(c: Card) {
  const kind = kindByKey(c.kind);
  if (!kind || !c.author) throw missing();
  return {
    resourceId: c.id,
    kind: c.kind,
    name: c.name,
    ...(c.fileName ? { fileName: c.fileName } : {}),
    title: c.title,
    summary: c.summary,
    authorId: c.authorId,
    authorUsername: c.author.username,
    authorDisplayName: c.author.displayName,
    latestVersionId: c.latestVersionId,
    version: c.version,
    downloadCount: c.downloadCount,
    likeCount: c.likeCount,
    updatedAt: c.lastReleasedAt.toISOString(),
    webUrl: absolute(resourceHref(kind.pathSegment, c.author.username, c.name)),
    delivery: kind.delivery,
  };
}

export async function resources(request: Request) {
  const params = new URL(request.url).searchParams;
  for (const key of params.keys()) if (params.getAll(key).length > 1) throw invalid();
  const query = listQuery.safeParse(Object.fromEntries(params));
  if (!query.success) throw invalid();
  const { items, total, page, pageSize } = await listResources(query.data);
  return {
    items: items.filter((item) => item.author).map(card),
    total,
    page,
    pageSize,
    hasMore: page * pageSize < total,
  };
}

export async function resourceDetail(resourceId: string) {
  const { identity, catalog } = container();
  const detail = await catalog.findById(resourceId);
  const latest = detail?.versions[0];
  if (!detail || !latest) throw missing();
  const author = (await identity.accounts.authorsByIds([detail.authorId])).get(detail.authorId);
  if (!author) throw missing();
  const base = { ...card({ ...detail, author }), license: detail.license, notes: latest.notes };
  const payload = latest.payload;
  if (payload.delivery === "link") return { ...base, links: payload.links, download: null };
  const kind = catalog.kinds.get(detail.kind);
  if (kind.delivery !== "package") throw new Error("交付方式与资源类型不一致");
  const file = {
    url: absolute(`/api/v1/resources/${resourceId}/versions/${latest.id}/download`),
    size: payload.size,
    sha256: payload.sha256,
  };
  const { install } = kind;
  const download =
    install.format === "zip"
      ? { ...file, format: install.format, archiveRoot: install.archiveRoot(detail.name), files: detail.files }
      : { ...file, format: install.format };
  return { ...base, links: [], download };
}
