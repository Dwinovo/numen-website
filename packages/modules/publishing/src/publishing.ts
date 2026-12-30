import {
  type Catalog,
  checkLinkDraft,
  checkPackageDraft,
  type PackageFile,
  type Problem,
  type PublishInput,
  type ResourceLink,
  type VersionFileRecord,
} from "@numen/catalog";
import { type Actor, AppError, type Authorizer, type ObjectStorage, type RateLimiter } from "@numen/kernel";
import { buildArchive, sha256 } from "./archive";
import { publishingPermissions } from "./permissions";

/** 审核策略：一个版本提交后直接公开，还是进审核队列。由审核模块提供，经组装入口注入。 */
export type ReviewPolicy = (submission: { kind: string; authorId: string }) => Promise<"publish" | "review">;

export interface PublishingDeps {
  catalog: Catalog;
  storage: ObjectStorage;
  reviewPolicy: ReviewPolicy;
  authz: Authorizer;
  rateLimiter: RateLimiter;
}

interface CommonInput {
  kind: string;
  /** 以谁的名义发布。网页上只能是自己；系统（命令行上架官方内容）可以指定 */
  authorId: string;
  input: PublishInput;
  license: string;
  version: string;
  notes?: string;
}

export interface PublishResult {
  resourceId: string;
  versionId: string;
  name: string;
  status: "published" | "pending_review";
}

const rejected = (problems: Problem[]) =>
  new AppError("invalid", "publishing.rejected", problems[0]?.message ?? "内容不符合要求", { problems });

const encoder = new TextEncoder();

/** 每人每小时最多提交几次（含失败的），防止刷队列和存储 */
const SUBMIT_LIMIT = { limit: 20, windowSeconds: 3600 };

export function createPublishing(deps: PublishingDeps) {
  const { catalog } = deps;

  /** 登录用户只能以自己的名义发布，要有发布权限，并且限频。系统操作不受限制 */
  async function admit(common: CommonInput, actor: Actor) {
    if (actor.userId === null) return;
    await deps.authz.require(actor.userId, publishingPermissions.resourcePublish.key);
    if (common.authorId !== actor.userId) {
      throw new AppError("forbidden", "publishing.not_author", "只能以自己的名义发布");
    }
    const limit = await deps.rateLimiter.consume(`publishing:submit:${actor.userId}`, SUBMIT_LIMIT);
    if (!limit.allowed) {
      throw new AppError("rate_limited", "publishing.rate_limited", "提交太频繁，请稍后再试", {
        retryAfterSeconds: limit.retryAfterSeconds,
      });
    }
  }

  async function submit(
    common: CommonInput,
    meta: { name: string; title: string; summary: string },
    payload: Parameters<Catalog["submitVersion"]>[0]["payload"],
    files: VersionFileRecord[],
    actor: Actor,
  ): Promise<PublishResult> {
    const decision = await deps.reviewPolicy({ kind: common.kind, authorId: common.authorId });
    const { resourceId, versionId } = await catalog.submitVersion(
      {
        kind: common.kind,
        authorId: common.authorId,
        meta,
        license: common.license,
        version: common.version.trim(),
        notes: common.notes?.trim() ?? "",
        payload,
        files,
        publish: decision === "publish",
      },
      actor,
    );
    return { resourceId, versionId, name: meta.name, status: decision === "publish" ? "published" : "pending_review" };
  }

  return {
    /**
     * 发布文件包类资源（技能、人设）：检查（和发布表单在浏览器里跑的是同一个函数）→ 按交付格式准备文件 → 记录版本。
     */
    async publishPackage(
      common: CommonInput & { files: readonly PackageFile[] },
      actor: Actor,
    ): Promise<PublishResult> {
      const kind = catalog.kinds.get(common.kind);
      await admit(common, actor);
      if (kind.delivery !== "package") throw new Error(`${kind.key} 不是文件包类资源`);

      const checked = checkPackageDraft(kind, { input: common.input, files: common.files });
      if (checked.problems.length > 0 || !checked.meta) throw rejected(checked.problems);
      const { readmePath, ...meta } = checked.meta;

      const files = checked.files.map((f) => {
        const bytes = encoder.encode(f.text);
        return { path: f.path, size: bytes.byteLength, sha256: sha256(bytes), content: f.text };
      });
      if (kind.install.format === "markdown") {
        if (files.length !== 1) throw new Error("单文件交付必须且只能有一个文件");
        return submit(common, meta, { delivery: "package", readmePath }, files, actor);
      }

      const archive = buildArchive(checked.files, kind.install.archiveRoot(meta.name));
      const digest = sha256(archive);
      const objectKey = catalog.packageObjectKey(
        { kind: kind.key, authorId: common.authorId, name: meta.name },
        digest,
      );
      await deps.storage.put(objectKey, archive, {
        contentType: "application/zip",
        immutable: true,
        downloadName: `${meta.name}-${common.version.trim()}.zip`,
      });

      return submit(
        common,
        meta,
        {
          delivery: "package",
          objectKey,
          sha256: digest,
          size: archive.byteLength,
          fileCount: files.length,
          readmePath,
        },
        files,
        actor,
      );
    },

    /** 发布外链类资源（插件）：检查链接 → 记录版本。 */
    async publishLinks(common: CommonInput & { links: readonly ResourceLink[] }, actor: Actor): Promise<PublishResult> {
      const kind = catalog.kinds.get(common.kind);
      await admit(common, actor);
      if (kind.delivery !== "link") throw new Error(`${kind.key} 不是外链类资源`);

      const checked = checkLinkDraft(kind, { input: common.input, links: common.links });
      if (checked.problems.length > 0 || !checked.meta) throw rejected(checked.problems);
      return submit(common, checked.meta, { delivery: "link", links: checked.links }, [], actor);
    },

    /** 作者撤回自己还在审核的版本 */
    async withdraw(versionId: string, actor: Actor): Promise<void> {
      if (actor.userId === null) throw new Error("撤回要指明是哪个作者");
      await catalog.withdrawVersion({ versionId, authorId: actor.userId }, actor);
    },
  };
}

export type Publishing = ReturnType<typeof createPublishing>;
