import {
  type Catalog,
  checkLinks,
  metaFromInput,
  type PublishInput,
  type ResourceLink,
  type VersionFileRecord,
} from "@numen/catalog";
import { type Actor, AppError, type Authorizer, type ObjectStorage, type RateLimiter } from "@numen/kernel";
import { buildArchive, sha256 } from "./archive";
import { checkPackageFiles, type UploadedFile } from "./files";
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
  tags: readonly string[];
  version: string;
  notes?: string;
}

export interface PublishResult {
  resourceId: string;
  versionId: string;
  name: string;
  status: "published" | "pending_review";
}

const rejected = (problems: string[]) =>
  new AppError("invalid", "publishing.rejected", problems[0] ?? "内容不符合要求", { problems });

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
        tags: common.tags,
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
     * 发布文件包类资源（技能、人设）：通用检查 → 类型自己的检查 → 打包存进对象存储 → 记录版本。
     */
    async publishPackage(
      common: CommonInput & { files: readonly UploadedFile[] },
      actor: Actor,
    ): Promise<PublishResult> {
      const kind = catalog.kinds.get(common.kind);
      await admit(common, actor);
      if (kind.delivery !== "package") throw new Error(`${kind.key} 不是文件包类资源`);

      const checked = checkPackageFiles(kind.limits, common.files);
      if (!checked.ok) throw rejected(checked.problems);
      const inspected = kind.inspect(checked.files, common.input);
      if (!inspected.ok) throw rejected(inspected.problems);
      const { readmePath, ...meta } = inspected.meta;

      const archive = buildArchive(checked.files, kind.install.archiveRoot(meta.name));
      const digest = sha256(archive);
      const objectKey = catalog.packageObjectKey(
        { kind: kind.key, authorId: common.authorId, name: meta.name },
        digest,
      );
      // 按内容寻址：同一个压缩包重复上传只会覆盖成同样的内容
      await deps.storage.put(objectKey, archive, {
        contentType: "application/zip",
        immutable: true,
        downloadName: `${meta.name}-${common.version.trim()}.zip`,
      });

      const files = checked.files.map((f) => {
        const bytes = encoder.encode(f.text);
        return { path: f.path, size: bytes.byteLength, sha256: sha256(bytes), content: f.text };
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

      const links = common.links.map((l) => ({ platform: l.platform, url: l.url.trim() }));
      const meta = metaFromInput(common.input);
      const problems = [...(meta.ok ? [] : meta.problems), ...checkLinks(kind, links)];
      if (problems.length > 0 || !meta.ok) throw rejected(problems);
      return submit(common, meta.meta, { delivery: "link", links }, [], actor);
    },

    /** 作者撤回自己还在审核的版本 */
    async withdraw(versionId: string, actor: Actor): Promise<void> {
      if (actor.userId === null) throw new Error("撤回要指明是哪个作者");
      await catalog.withdrawVersion({ versionId, authorId: actor.userId }, actor);
    },
  };
}

export type Publishing = ReturnType<typeof createPublishing>;
