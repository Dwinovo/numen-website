import {
  type Catalog,
  checkLinks,
  metaFromInput,
  type PublishInput,
  type ResourceLink,
  type VersionFileRecord,
} from "@numen/catalog";
import { AppError, type ObjectStorage } from "@numen/kernel";
import { buildArchive, sha256 } from "./archive";
import { checkPackageFiles, type UploadedFile } from "./files";

/**
 * 审核策略：一个版本提交后直接公开，还是进审核队列。
 * 由组装入口提供（现在：官方系统账号直接公开，其余等审核；以后由 moderation 模块决定）。
 */
export type ReviewPolicy = (submission: {
  kind: string;
  authorId: string;
  submittedBy: string | null;
}) => Promise<"publish" | "review">;

export interface PublishingDeps {
  catalog: Catalog;
  storage: ObjectStorage;
  reviewPolicy: ReviewPolicy;
}

interface CommonInput {
  kind: string;
  authorId: string;
  submittedBy: string | null;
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

export function createPublishing(deps: PublishingDeps) {
  const { catalog } = deps;

  async function submit(
    common: CommonInput,
    meta: { name: string; title: string; summary: string },
    payload: Parameters<Catalog["submitVersion"]>[0]["payload"],
    files: VersionFileRecord[],
  ): Promise<PublishResult> {
    const decision = await deps.reviewPolicy({
      kind: common.kind,
      authorId: common.authorId,
      submittedBy: common.submittedBy,
    });
    const { resourceId, versionId } = await catalog.submitVersion({
      kind: common.kind,
      authorId: common.authorId,
      submittedBy: common.submittedBy,
      meta,
      license: common.license,
      tags: common.tags,
      version: common.version.trim(),
      notes: common.notes?.trim() ?? "",
      payload,
      files,
      publish: decision === "publish",
    });
    return { resourceId, versionId, name: meta.name, status: decision === "publish" ? "published" : "pending_review" };
  }

  return {
    /**
     * 发布文件包类资源（技能、人设）：通用检查 → 类型自己的检查 → 打包存进对象存储 → 记录版本。
     */
    async publishPackage(common: CommonInput & { files: readonly UploadedFile[] }): Promise<PublishResult> {
      const kind = catalog.kinds.get(common.kind);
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
      await deps.storage.put(objectKey, archive, { contentType: "application/zip", immutable: true });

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
      );
    },

    /** 发布外链类资源（插件）：检查链接 → 记录版本。 */
    async publishLinks(common: CommonInput & { links: readonly ResourceLink[] }): Promise<PublishResult> {
      const kind = catalog.kinds.get(common.kind);
      if (kind.delivery !== "link") throw new Error(`${kind.key} 不是外链类资源`);

      const links = common.links.map((l) => ({ platform: l.platform, url: l.url.trim() }));
      const meta = metaFromInput(common.input);
      const problems = [...(meta.ok ? [] : meta.problems), ...checkLinks(kind, links)];
      if (problems.length > 0 || !meta.ok) throw rejected(problems);
      return submit(common, meta.meta, { delivery: "link", links }, []);
    },
  };
}

export type Publishing = ReturnType<typeof createPublishing>;
