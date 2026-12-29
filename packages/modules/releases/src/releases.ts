import { createHash } from "node:crypto";
import { appendEvents, type Db, uniqueViolation } from "@numen/db-kit";
import {
  type Actor,
  AppError,
  type CdnPurger,
  type Clock,
  createEvent,
  type DirectUpload,
  isId,
  newId,
  type ObjectStorage,
  systemClock,
  type UsageCounter,
} from "@numen/kernel";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { CHANNELS, type Channel, isBuildChannel, outbox, release, releaseFile } from "./db/schema";
import type { ReleaseFilesPayload } from "./events";
import { releasesMetrics } from "./metrics";
import { compareDotted, isDottedVersion } from "./versions";

export interface ReleasesDeps {
  db: Db;
  /** 静态文件的存储：jar 的正式位置和等着核对的上传都在这里 */
  storage: ObjectStorage;
  /** 给上传方签发直传地址 */
  uploads: DirectUpload;
  /** jar 文件名的前缀：<前缀>-<加载器>-<MC 版本>-<发布版本号>.jar，如 numen */
  artifact: string;
  /** 下载计数（指标 releases.downloads） */
  usage: UsageCounter;
  /** 文件是永久缓存的：撤回、清掉旧的实时构建后按网址刷新，不然边缘节点还会继续发 */
  cdn: CdnPurger;
  clock?: Clock;
}

/** 一次发版落在哪：哪个 MC 版本、哪个版本号、哪个渠道；实时构建还要提交号（完整的，或者至少前 9 位） */
export interface ReleaseTarget {
  mc: string;
  version: string;
  channel: Channel;
  commit?: string | undefined;
}

export interface UploadSlot {
  loader: string;
  uploadId: string;
  /** PUT 这个地址把 jar 传上来 */
  putUrl: string;
  expiresAt: Date;
}

export interface PublishInput extends ReleaseTarget {
  commit: string;
  /** 正式渠道是 Markdown 原文，构建渠道是提交标题（纯文本） */
  changelog: string;
  /** 每个加载器一个，uploadId 来自 createUploads */
  files: readonly { loader: string; uploadId: string }[];
  /** 谁发的，进操作日志：CI 运行的网址，或者「命令行」 */
  source: string;
  /** 补登以前的版本时用原来的发布时间；不给就是现在 */
  publishedAt?: Date | undefined;
}

export interface ReleaseFileView {
  loader: string;
  name: string;
  size: number;
  sha256: string;
  objectKey: string;
  /** 公开下载地址（CDN）；null 表示没有，由应用读出来转发（本地开发） */
  url: string | null;
}

export interface ReleaseView extends ReleaseTarget {
  id: string;
  /** 发布版本号：正式版就是版本号，预发布带渠道（0.1.8-beta），实时构建再带提交号（0.1.8-dev+f255b6ef3） */
  label: string;
  commit: string;
  changelog: string;
  publishedAt: Date;
  files: ReleaseFileView[];
}

const UPLOAD_TTL_SECONDS = 3600;
const MAX_JAR_BYTES = 128 * 1024 * 1024;
const MAX_LOADERS = 8;
const MAX_CHANGELOG_LENGTH = 20_000;
const LOADER = /^[a-z][a-z0-9]{1,31}$/;
const COMMIT = /^[0-9a-f]{40}$/;
/** 找某次实时构建时提交号至少给到发布版本号里的那 9 位 */
const COMMIT_PREFIX = /^[0-9a-f]{9,40}$/;
const BUILD_COMMIT_LENGTH = 9;
/** 每个 MC 版本每个构建渠道只留最近几次（按登记时间），更早的自动清掉 */
export const BUILDS_KEPT = 10;
const JAR_TYPE = "application/java-archive";

/**
 * 直传上来、还没核对的文件放在 incoming/ 下（桶上有生命周期规则，一天后自动删）；核对过的才写到 mod/ 下的正式位置。
 * 命令行补登时也先把文件传到这里，再走同一个 publish
 */
export const uploadKey = (uploadId: string) => `incoming/${uploadId}`;

/**
 * 发布版本号，和模组仓库的叫法一致：正式版就是版本号，预发布是 <版本号>-<渠道>，
 * 实时构建是 <版本号>-<渠道>+<提交号前 9 位>（semver 的构建元数据）
 */
export function releaseLabel(version: string, channel: Channel, commit?: string): string {
  if (channel === "release") return version;
  if (!isBuildChannel(channel)) return `${version}-${channel}`;
  if (!commit) throw new Error("实时构建的发布版本号要有提交号");
  return `${version}-${channel}+${commit.slice(0, BUILD_COMMIT_LENGTH)}`;
}

/** 文件名和存储路径里不放 +（网址里是空格的意思） */
const fileLabel = (label: string) => label.replaceAll("+", "-");

const invalid = (code: string, message: string, details?: Record<string, unknown>) =>
  new AppError("invalid", `releases.${code}`, message, details);
const conflict = (code: string, message: string, details?: Record<string, unknown>) =>
  new AppError("conflict", `releases.${code}`, message, details);

function checkMc(mc: string) {
  if (!isDottedVersion(mc)) throw invalid("mc_invalid", `MC 版本格式不对：${mc}`);
}

/** 核对后给出这个目标的发布版本号 */
function checkTarget({ mc, version, channel, commit }: ReleaseTarget): string {
  checkMc(mc);
  if (!isDottedVersion(version))
    throw invalid("version_invalid", `版本号要是 0.1.8 这样的数字（不带渠道）：${version}`);
  if (!CHANNELS.includes(channel)) throw invalid("channel_invalid", `渠道只能是 ${CHANNELS.join("、")}`);
  if (isBuildChannel(channel) && !(commit && COMMIT_PREFIX.test(commit))) {
    throw invalid("commit_invalid", `实时构建要给出提交号（至少前 ${BUILD_COMMIT_LENGTH} 位）`);
  }
  return releaseLabel(version, channel, commit);
}

function checkLoaders(loaders: readonly string[]) {
  if (loaders.length === 0 || loaders.length > MAX_LOADERS) {
    throw invalid("loaders_invalid", `一次发版要有 1 到 ${MAX_LOADERS} 个加载器`);
  }
  if (new Set(loaders).size !== loaders.length) throw invalid("loaders_duplicate", "加载器重复了");
  for (const loader of loaders) {
    if (!LOADER.test(loader)) throw invalid("loader_invalid", `加载器名不对：${loader}`);
  }
}

/** 核对后给出要存的更新日志：去掉首尾空白（提交标题、文件末尾常带换行），存的和比较的都是它 */
function checkChangelog(changelog: string): string {
  const text = changelog.trim();
  if (text === "") throw invalid("changelog_empty", "更新日志不能是空的");
  if (text.length > MAX_CHANGELOG_LENGTH) throw invalid("changelog_too_long", "更新日志太长了");
  return text;
}

const sha256 = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
/** jar 就是 zip：开头是本地文件头 PK\x03\x04 */
const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/**
 * 模组发版和实时构建。上传方（模组仓库的工作流）先 createUploads 拿直传地址、把 jar 直接 PUT 进对象存储，
 * 再 publish 登记：这里读回文件、自己算大小和 SHA-256、统一命名后放到正式位置，一次事务写进这次发版的所有文件。
 * 同样的内容重复登记什么也不变（发版会重跑）；同一个版本换了 jar 或提交，一律拒绝。
 * 只有更新日志不同，就是更正日志：照新的改（ADR releases 0003）。运维也能单独改（editChangelog）。
 * 实时构建（构建渠道）每个提交一份，登记新的之后只留最近 BUILDS_KEPT 次（ADR releases 0004）。
 */
export function createReleases({ db, storage, uploads, artifact, usage, cdn, clock = systemClock }: ReleasesDeps) {
  type Row = typeof release.$inferSelect;
  type FileRow = typeof releaseFile.$inferSelect;

  const fileView = (f: FileRow): ReleaseFileView => ({
    loader: f.loader,
    name: f.name,
    size: f.size,
    sha256: f.sha256,
    objectKey: f.objectKey,
    url: storage.publicUrl(f.objectKey),
  });

  const view = (r: Row, files: readonly FileRow[]): ReleaseView => ({
    id: r.id,
    mc: r.mc,
    version: r.version,
    channel: r.channel,
    label: r.label,
    commit: r.commit,
    changelog: r.changelog,
    publishedAt: r.publishedAt,
    files: files.map(fileView).sort((a, b) => a.loader.localeCompare(b.loader)),
  });

  async function filesOf(ids: readonly string[]) {
    if (ids.length === 0) return new Map<string, FileRow[]>();
    const rows = await db
      .select()
      .from(releaseFile)
      .where(inArray(releaseFile.releaseId, [...ids]));
    const map = new Map<string, FileRow[]>();
    for (const f of rows) map.set(f.releaseId, [...(map.get(f.releaseId) ?? []), f]);
    return map;
  }

  async function find(mc: string, label: string) {
    const [row] = await db
      .select()
      .from(release)
      .where(and(eq(release.mc, mc), eq(release.label, label)));
    if (!row) return null;
    return { row, files: (await filesOf([row.id])).get(row.id) ?? [] };
  }

  /** 下架一次发版：下载页不再列出，文件删掉并刷新 CDN，同一个版本不能再发。撤回和清旧的实时构建都走这里 */
  async function retire(row: Row, files: readonly FileRow[], reason: string, actor: Actor) {
    const now = clock.now();
    await db.transaction(async (tx) => {
      await tx.update(release).set({ withdrawnAt: now, withdrawReason: reason }).where(eq(release.id, row.id));
      await appendEvents(tx, outbox, [
        createEvent(
          "releases.withdrawn",
          { releaseId: row.id, mc: row.mc, version: row.version, channel: row.channel, label: row.label, reason },
          actor,
          now,
        ),
      ]);
    });
    await Promise.all(files.map((f) => storage.delete(f.objectKey)));
    await cdn.purgeUrls(files.flatMap((f) => storage.publicUrl(f.objectKey) ?? []));
  }

  /** 这个 MC 版本的这个构建渠道只留最近 BUILDS_KEPT 次，更早的下架 */
  async function pruneBuilds(mc: string, channel: Channel, actor: Actor) {
    const stale = await db
      .select()
      .from(release)
      .where(and(eq(release.mc, mc), eq(release.channel, channel), isNull(release.withdrawnAt)))
      .orderBy(desc(release.publishedAt), desc(release.createdAt))
      .offset(BUILDS_KEPT);
    const files = await filesOf(stale.map((r) => r.id));
    for (const row of stale) {
      await retire(row, files.get(row.id) ?? [], `只保留最近 ${BUILDS_KEPT} 次实时构建`, actor);
    }
  }

  async function writeChangelog(row: Row, changelog: string, actor: Actor) {
    const now = clock.now();
    await db.transaction(async (tx) => {
      await tx.update(release).set({ changelog }).where(eq(release.id, row.id));
      await appendEvents(tx, outbox, [
        createEvent(
          "releases.changelog_edited",
          { releaseId: row.id, mc: row.mc, version: row.version, channel: row.channel, label: row.label },
          actor,
          now,
        ),
      ]);
    });
  }

  async function readStaged(file: { loader: string; uploadId: string }) {
    const object = isId(file.uploadId) ? await storage.get(uploadKey(file.uploadId)) : null;
    if (!object) {
      throw invalid("upload_missing", `${file.loader} 的文件没有传上来，或者上传地址已经过期`, {
        loader: file.loader,
      });
    }
    const { body } = object;
    if (body.byteLength > MAX_JAR_BYTES) throw invalid("file_too_large", `${file.loader} 的文件太大了`);
    if (!isZip(body)) throw invalid("not_a_jar", `${file.loader} 传上来的不是 jar 文件`);
    return { loader: file.loader, body, size: body.byteLength, sha256: sha256(body) };
  }

  return {
    /** 给这个 MC 版本的几个加载器各签发一个直传地址 */
    createUploads(input: { mc: string; loaders: readonly string[] }): UploadSlot[] {
      checkMc(input.mc);
      checkLoaders(input.loaders);
      const expiresAt = new Date(clock.now().getTime() + UPLOAD_TTL_SECONDS * 1000);
      return input.loaders.map((loader) => {
        const uploadId = newId();
        return { loader, uploadId, putUrl: uploads.uploadUrl(uploadKey(uploadId), UPLOAD_TTL_SECONDS), expiresAt };
      });
    },

    /** 登记一次发版。created：这次写进了新文件；false 表示和已有的完全一样，什么也没变 */
    async publish(input: PublishInput, actor: Actor): Promise<{ created: boolean; release: ReleaseView }> {
      if (!COMMIT.test(input.commit)) throw invalid("commit_invalid", "提交号要是完整的 40 位");
      const label = checkTarget(input);
      checkLoaders(input.files.map((f) => f.loader));
      const changelog = checkChangelog(input.changelog);

      const existing = await find(input.mc, label);
      if (existing) {
        const { row } = existing;
        if (row.withdrawnAt) throw conflict("withdrawn", `${row.label} 已经撤回，不能再发`);
        if (row.commit !== input.commit) {
          throw conflict("commit_changed", `这个版本已经用提交 ${row.commit.slice(0, 7)} 发过了`, {
            commit: row.commit,
          });
        }
      }

      const staged = await Promise.all(input.files.map(readStaged));
      const known = new Map((existing?.files ?? []).map((f) => [f.loader, f]));
      for (const s of staged) {
        const prev = known.get(s.loader);
        if (prev && prev.sha256 !== s.sha256) {
          throw conflict("file_changed", `这个版本的 ${s.loader} 已经发过，内容不一样`, { loader: s.loader });
        }
      }

      // 文件和提交都核对过了，才认更正日志：被拒的请求不会顺带改掉日志
      if (existing && existing.row.changelog !== changelog) {
        await writeChangelog(existing.row, changelog, actor);
      }

      const fresh = staged.filter((s) => !known.has(s.loader));
      if (fresh.length > 0) {
        const files = fresh.map((s) => {
          const name = `${artifact}-${s.loader}-${input.mc}-${fileLabel(label)}.jar`;
          return { ...s, name, objectKey: `mod/${input.mc}/${fileLabel(label)}/${name}` };
        });
        // 先放好文件再写记录：记录写不进去（并发、断线），重来时同样的字节覆盖同一个位置，没人知道这个地址
        await Promise.all(
          files.map((f) =>
            storage.put(f.objectKey, f.body, { contentType: JAR_TYPE, immutable: true, downloadName: f.name }),
          ),
        );
        const releaseId = existing?.row.id ?? newId();
        const now = clock.now();
        const payload: ReleaseFilesPayload = {
          releaseId,
          mc: input.mc,
          version: input.version,
          channel: input.channel,
          label,
          commit: input.commit,
          loaders: files.map((f) => f.loader),
          source: input.source,
        };
        try {
          await db.transaction(async (tx) => {
            if (!existing) {
              await tx.insert(release).values({
                id: releaseId,
                mc: input.mc,
                version: input.version,
                channel: input.channel,
                label,
                commit: input.commit,
                changelog,
                publishedAt: input.publishedAt ?? now,
              });
            }
            await tx.insert(releaseFile).values(
              files.map((f) => ({
                releaseId,
                loader: f.loader,
                name: f.name,
                objectKey: f.objectKey,
                size: f.size,
                sha256: f.sha256,
              })),
            );
            await appendEvents(tx, outbox, [
              createEvent(existing ? "releases.loaders_added" : "releases.published", payload, actor, now),
            ]);
          });
        } catch (error) {
          if (uniqueViolation(error)) {
            throw conflict("concurrent", "这个版本正被另一个请求同时登记，稍后重试");
          }
          throw error;
        }
      }

      await Promise.all(input.files.map((f) => storage.delete(uploadKey(f.uploadId))));
      if (!existing && isBuildChannel(input.channel)) await pruneBuilds(input.mc, input.channel, actor);
      const saved = await find(input.mc, label);
      if (!saved) throw new Error("刚登记的版本查不到");
      return { created: fresh.length > 0, release: view(saved.row, saved.files) };
    },

    /**
     * 下载页：所有没撤回的版本和实时构建。MC 版本从新到旧，同一 MC 版本里版本号从新到旧，
     * 同一版本号按渠道稳定的在前（实时构建在最后），同一渠道里新登记的在前
     */
    async list(): Promise<ReleaseView[]> {
      const rows = await db.select().from(release).where(isNull(release.withdrawnAt));
      const files = await filesOf(rows.map((r) => r.id));
      return rows
        .sort(
          (a, b) =>
            compareDotted(b.mc, a.mc) ||
            compareDotted(b.version, a.version) ||
            CHANNELS.indexOf(a.channel) - CHANNELS.indexOf(b.channel) ||
            b.publishedAt.getTime() - a.publishedAt.getTime(),
        )
        .map((r) => view(r, files.get(r.id) ?? []));
    },

    /**
     * 撤回：下载页不再列出、文件删掉并刷新 CDN，同一个版本不能再发。返回删掉了几个文件；
     * 已经撤回的再撤一次什么也不做
     */
    async withdraw(target: ReleaseTarget, reason: string, actor: Actor): Promise<{ removedFiles: number }> {
      const found = await find(target.mc, checkTarget(target));
      if (!found) throw new AppError("not_found", "releases.not_found", "没有这个版本");
      if (found.row.withdrawnAt) return { removedFiles: 0 };
      await retire(found.row, found.files, reason, actor);
      return { removedFiles: found.files.length };
    },

    /**
     * 改写已经发出去的版本的更新日志（运维用，比如把自动生成的提交记录换成人工写的）。文件、提交号不动；
     * 和现有的一样就什么也不做。返回 changed：这次有没有改
     */
    async editChangelog(target: ReleaseTarget, changelog: string, actor: Actor): Promise<{ changed: boolean }> {
      const label = checkTarget(target);
      const text = checkChangelog(changelog);
      const found = await find(target.mc, label);
      if (!found) throw new AppError("not_found", "releases.not_found", "没有这个版本");
      if (found.row.withdrawnAt) throw conflict("withdrawn", `${label} 已经撤回`);
      if (found.row.changelog === text) return { changed: false };
      await writeChangelog(found.row, text, actor);
      return { changed: true };
    },

    /**
     * 下载一个 jar 并计数（同一访客一天内重复下载同一个文件只算一次）。只认登记过、没撤回的。
     * 有 CDN 地址就跳过去，没有（本地开发）由应用转发内容
     */
    async download(
      objectKey: string,
      visitor: string,
    ): Promise<
      | { type: "redirect"; url: string }
      | { type: "inline"; fileName: string; body: Uint8Array; contentType: string }
      | null
    > {
      const [row] = await db
        .select({ name: releaseFile.name, loader: releaseFile.loader, mc: release.mc, channel: release.channel })
        .from(releaseFile)
        .innerJoin(release, eq(release.id, releaseFile.releaseId))
        .where(and(eq(releaseFile.objectKey, objectKey), isNull(release.withdrawnAt)));
      if (!row) return null;
      await usage.count(releasesMetrics.downloads.key, {
        dimensions: { mc: row.mc, loader: row.loader, channel: row.channel },
        unique: `${objectKey}\n${visitor}`,
      });
      const url = storage.publicUrl(objectKey);
      if (url) return { type: "redirect", url };
      const object = await storage.get(objectKey);
      if (!object) throw new Error(`对象存储里找不到 ${objectKey}`);
      return { type: "inline", fileName: row.name, body: object.body, contentType: object.contentType };
    },

    /** 看板：一共有几个版本号、覆盖多少个 MC 版本，最近几次发版（实时构建不算发版） */
    async overview(recent = 5) {
      const rows = (await db.select().from(release).where(isNull(release.withdrawnAt))).filter(
        (r) => !isBuildChannel(r.channel),
      );
      const latest = [...rows].sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime()).slice(0, recent);
      return {
        versions: new Set(rows.map((r) => r.label)).size,
        mcVersions: new Set(rows.map((r) => r.mc)).size,
        releases: rows.length,
        latest: latest.map((r) => ({
          mc: r.mc,
          label: r.label,
          publishedAt: r.publishedAt,
        })),
      };
    },
  };
}

export type Releases = ReturnType<typeof createReleases>;
