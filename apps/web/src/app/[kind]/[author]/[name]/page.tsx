import type { ResourceKind, VersionSummary } from "@numen/catalog";
import { CONTENT_TYPES, LICENSES, REACTIONS, REPORT_REASONS } from "@numen/composition/content";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { cache } from "react";
import { CopyText } from "@/components/catalog/CopyText";
import styles from "@/components/catalog/catalog.module.css";
import { DetailTabs, type TabPanel } from "@/components/catalog/DetailTabs";
import { FileBrowser } from "@/components/catalog/FileBrowser";
import { formatBytes, formatCount, formatDate, iconOf } from "@/components/catalog/format";
import { OfficialBadge } from "@/components/catalog/OfficialBadge";
import { Comments } from "@/components/engagement/Comments";
import { Reactions } from "@/components/engagement/Reactions";
import { ReportButton } from "@/components/engagement/ReportButton";
import { Markdown } from "@/components/markdown/Markdown";
import { type Detail, findResource, listTags } from "@/server/catalog";
import { kindBySegment } from "@/server/kinds";

// 详情对所有人一样，不读 Cookie 和请求头，交给 CDN 缓存一分钟
export const revalidate = 60;
// 不在构建时生成任何详情页（构建时没有数据库），第一次访问时生成再缓存
export const generateStaticParams = () => [];

type Params = { kind: string; author: string; name: string };
type Props = { params: Promise<Params> };

const decode = (raw: string) => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return null; // 地址里有残缺的 % 编码
  }
};

const load = cache(async (p: Params) => {
  const kind = kindBySegment(p.kind);
  const author = decode(p.author);
  const name = decode(p.name);
  if (!kind || !author || !name) return null;
  const detail = await findResource(kind, author, name);
  return detail ? { kind, detail } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(await params);
  if (!found) return { title: "没有找到 · 言出法随" };
  const { kind, detail } = found;
  return {
    title: `${detail.title}（${detail.author.username}/${detail.name}）· ${kind.label} · 言出法随`,
    description: detail.summary,
  };
}

const licenseLabel = (key: string) => LICENSES.find((l) => l.key === key)?.label ?? key;
const reportReasons = REPORT_REASONS.map(({ key, label }) => ({ key, label }));

export default async function ResourceDetailPage({ params }: Props) {
  const found = await load(await params);
  if (!found) notFound();
  const { kind, detail } = found;
  const tags = await listTags();
  const tagLabels = new Map(tags.map((t) => [t.key, t.label]));
  const latest = detail.versions[0];
  const icon = iconOf(detail.title, detail.name);
  const authorHref = `/u/${encodeURIComponent(detail.author.username)}`;
  // 这个资源作为站上一条内容的引用：评论、举报都用它
  const asContent = { type: CONTENT_TYPES.resource, id: detail.id };

  const panels: TabPanel[] = [];
  if (kind.delivery === "package" && latest?.payload.delivery === "package") {
    if (detail.readme !== null) {
      panels.push({
        key: "readme",
        label: "说明",
        content: (
          <div className={styles.readme}>
            <Markdown text={detail.readme} />
          </div>
        ),
      });
    }
    panels.push({
      key: "files",
      label: "文件",
      count: detail.files.length,
      content: (
        <FileBrowser
          versionId={latest.id}
          files={detail.files}
          initialPath={detail.readmePath}
          initialContent={detail.readme}
        />
      ),
    });
  }
  panels.push({
    key: "versions",
    label: "版本",
    count: detail.versions.length,
    content: <Versions versions={detail.versions} />,
  });

  return (
    <main className="gutter">
      <div className="wrap">
        <nav className="crumbs" aria-label="位置">
          <Link href={`/${kind.pathSegment}`}>{kind.label}</Link>
          {" / "}
          <Link href={authorHref}>{detail.author.displayName}</Link>
        </nav>

        <div className={styles.layout}>
          <header className={styles.layoutHead}>
            <div className="detail-head">
              <span className="icon" style={{ background: icon.color }} aria-hidden="true">
                {icon.letter}
              </span>
              <div className={styles.titleBlock}>
                <h1>{detail.title}</h1>
                <code>
                  @{detail.author.username}/{detail.name}
                </code>
              </div>
            </div>
            <p className={styles.summary}>{detail.summary}</p>
            {detail.tags.length > 0 && (
              <ul className={styles.tagLinks} aria-label="标签">
                {detail.tags.map((t) => (
                  <li key={t}>
                    <Link className="chip" href={`/${kind.pathSegment}?tag=${encodeURIComponent(t)}`}>
                      {tagLabels.get(t) ?? t}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </header>
          <div className={styles.layoutBody}>
            <DetailTabs panels={panels} />
            <Comments target={asContent} reportReasons={reportReasons} />
          </div>

          <aside className={`side ${styles.layoutSide}`}>
            <GetPanel kind={kind} detail={detail} latest={latest} />
            <Reactions target={asContent} buttons={reactionButtons(asContent.type)} />
            <section className="panel">
              <h2 className={styles.panelTitle}>信息</h2>
              <dl className="stat-list">
                <dt>作者</dt>
                <dd>
                  <Link href={authorHref} className={styles.authorLink}>
                    {detail.author.displayName}
                  </Link>
                  {detail.author.official && (
                    <>
                      {" "}
                      <OfficialBadge />
                    </>
                  )}
                </dd>
                <dt>版本</dt>
                <dd className="mono">{detail.version}</dd>
                <dt>更新于</dt>
                <dd>{formatDate(detail.lastReleasedAt)}</dd>
                <dt>首次发布</dt>
                <dd>{formatDate(detail.publishedAt)}</dd>
                {kind.delivery === "package" && (
                  <>
                    <dt>下载</dt>
                    <dd>{formatCount(detail.downloadCount)} 次</dd>
                  </>
                )}
                <dt>许可证</dt>
                <dd>{licenseLabel(detail.license)}</dd>
              </dl>
              <div className={styles.reportLine}>
                <ReportButton target={asContent} reasons={reportReasons} label="举报这个资源" />
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

/** 右栏的「怎么拿到它」：打包的资源给下载和安装位置，外链资源给原发布页 */
function GetPanel({
  kind,
  detail,
  latest,
}: {
  kind: ResourceKind;
  detail: Detail;
  latest: VersionSummary | undefined;
}): ReactNode {
  if (kind.delivery === "package") {
    if (latest?.payload.delivery !== "package") return null;
    const { payload } = latest;
    const extractTo = kind.install.extractTo(detail.author.username);
    const root = kind.install.archiveRoot(detail.name);
    return (
      <section className="panel">
        <a className={`btn btn-primary btn-lg ${styles.download}`} href={`/api/catalog/download/${latest.id}`} download>
          下载 v{latest.version}
        </a>
        <p className={styles.downloadMeta}>
          zip · {payload.fileCount} 个文件 · {formatBytes(payload.size)}
        </p>
        <h2 className={styles.panelTitle}>安装位置</h2>
        <CopyText text={extractTo} label="安装位置" className={styles.path} />
        <p className={styles.howto}>
          把压缩包解压到游戏目录下的这个文件夹
          {root && (
            <>
              （压缩包里已经带着 <code>{root}</code> 这一层）
            </>
          )}
          。
        </p>
      </section>
    );
  }

  const links = latest?.payload.delivery === "link" ? latest.payload.links : [];
  return (
    <section className="panel">
      <h2 className={styles.panelTitle}>下载地址</h2>
      {links.length > 0 ? (
        <ul className={styles.outLinks}>
          {links.map((link) => (
            <li key={link.url}>
              <a className="btn" href={link.url} target="_blank" rel="noopener noreferrer nofollow">
                {kind.platforms.find((p) => p.key === link.platform)?.label ?? hostOf(link.url)}
                <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.howto}>作者还没有填写下载地址。</p>
      )}
      <p className={styles.howto}>本站不托管文件，到原发布页下载。</p>
    </section>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function Versions({ versions }: { versions: readonly VersionSummary[] }) {
  return (
    <ol className={`versions ${styles.versionList}`}>
      {versions.map((v, i) => (
        <li className="version" key={v.id}>
          <div className="row">
            <span>
              <b>v{v.version}</b>
              {i === 0 && <span className={styles.latestMark}>最新</span>}
            </span>
            <span>{formatDate(v.publishedAt)}</span>
          </div>
          {v.notes.trim() ? <p className={styles.notes}>{v.notes}</p> : null}
          {v.payload.delivery === "package" && (
            <div className={`row ${styles.versionMeta}`}>
              <span className="mono" title={`sha256 ${v.payload.sha256}`}>
                {formatBytes(v.payload.size)} · sha256 {v.payload.sha256.slice(0, 12)}
              </span>
              <a href={`/api/catalog/download/${v.id}`} download>
                下载这个版本
              </a>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

/** 这种内容能做的互动（点赞、收藏），按钮文字来自配置 */
function reactionButtons(contentType: string) {
  return Object.entries(REACTIONS)
    .filter(([, r]) => (r.targets as readonly string[]).includes(contentType))
    .map(([kind, r]) => ({ kind, label: r.label, activeLabel: `已${r.label}` }));
}
