"use client";
import { Download, GitCommitHorizontal } from "lucide-react";
import { Fragment, useState } from "react";
import { formatBytes, formatDate, formatRelative } from "@/components/catalog/format";
import { Accordion } from "@/components/site/Accordion";
import { Mark } from "@/components/site/Brand";
import { BrandIcon, GITHUB, PLATFORMS } from "@/components/site/brands";
import { DownloadButton } from "@/components/site/DownloadButton";
import { SelectMenu } from "@/components/site/SelectMenu";
import { useScramble } from "@/components/site/useScramble";
import { ChannelSwitch } from "./ChannelSwitch";
import styles from "./download.module.css";
import { loaderInfo } from "./loaders";
import type { Channel, DownloadData, ModBuild, ModFile, ModRelease } from "./types";

type TagTone = "neutral" | "solid" | "accent" | "info" | "success" | "warning" | "destructive";

/** 渠道名照 Modrinth / CurseForge 的叫法用英文，玩家看惯了 */
const CHANNEL_LABEL: Record<Channel, string> = { release: "Release", beta: "Beta", alpha: "Alpha" };
/** 同一版本的几个渠道排列的先后：越稳定越靠前，位置固定，不随发布先后变 */
const CHANNEL_ORDER: readonly Channel[] = ["release", "beta", "alpha"];
/** 渠道的颜色：Release 绿、Beta 蓝、Alpha 琥珀。Release 是常态，只在要和别的渠道并排挑的时候才打标签 */
const CHANNEL_TONE: Record<Channel, TagTone> = { release: "success", beta: "info", alpha: "warning" };

/** 这次发版（或实时构建）里这个加载器的文件 */
const fileOf = (b: { files: readonly ModFile[] }, loader: string) => b.files.find((f) => f.loader === loader);

/**
 * 下载页的主体，从上到下三块（照 Node.js 的下载页）：
 * 1. 发布版本：一句话选好「适用于 Minecraft 几的什么加载器版言出法随几」，下面一个框里是这个文件和下载按钮；
 *    下拉只选到版本号；文件框左边拨渠道（这个版本没发的渠道变灰），中间是这个渠道的文件，右边下载；
 * 2. 更新日志：这个组合的全部发布版本，从新到旧；上面选了哪个版本，就只展开哪个；
 * 3. 实时构建：模组仓库每次提交自动打的包，一直在，不跟上面的选择走：所有 MC 版本的从新到旧列在一起，
 *    每行标着 MC 版本，右边每个加载器一个下载；不算「最新版本」，上面默认选的还是正式渠道。
 * 有哪些 MC 版本、加载器、版本全从发版记录来（server/releases.tsx），哪个 MC 版本有实时构建也一样，不写死。
 * 文件都在 CDN 上，按钮经计数接口跳过去；页面被 CDN 缓存，选择只在浏览器里做，不改地址。
 */
export function DownloadCenter({ data }: { data: DownloadData }) {
  // 默认选最新的 MC 版本（发版记录按 MC 版本从新到旧排）
  const [mc, setMc] = useState(data.releases[0]?.mc ?? data.targets[0]?.mc ?? "");
  const loaders = data.targets.find((t) => t.mc === mc)?.loaders ?? [];
  const [chosenLoader, setLoader] = useState<string | undefined>(loaders[0]);
  // 换了 MC 版本、原来的加载器那边没有时，落到第一个
  const loader = chosenLoader && loaders.includes(chosenLoader) ? chosenLoader : loaders[0];
  const [chosenVersion, setVersion] = useState<string | undefined>();
  // 更新日志里点过开关的条目。默认只开选中版本的几条，点一下就和默认反过来
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());

  const releases = data.releases.filter((b) => b.mc === mc && loader !== undefined && fileOf(b, loader) !== undefined);
  // 版本号（新的在前，去重）；换了条件、原来选的版本号不在里面了，就选最新的
  const versions = [...new Set(releases.map((b) => b.version))];
  const version = chosenVersion !== undefined && versions.includes(chosenVersion) ? chosenVersion : versions[0];
  // 这个版本号发过的几个渠道，按 Release、Beta、Alpha 排（越稳定越靠前）
  const variants = releases
    .filter((b) => b.version === version)
    .sort((a, b) => CHANNEL_ORDER.indexOf(a.channel) - CHANNEL_ORDER.indexOf(b.channel));

  const isOpen = (id: string) => variants.some((b) => b.id === id) !== toggled.has(id);
  const toggle = (id: string) =>
    setToggled((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  // 换了版本：更新日志里重新只展开这个版本的几条
  const pickVersion = (v: string) => {
    setVersion(v);
    setToggled(new Set());
  };

  return (
    <div className={styles.center}>
      <section className={`rise-in ${styles.release}`} aria-label="发布版本">
        {/* 句子里嵌着下拉（下拉是 div），外层不能用 p */}
        <fieldset className={styles.picker}>
          <legend className="vh">选择要下载的文件</legend>
          适用于 Minecraft
          <SelectMenu
            label="Minecraft 版本"
            options={data.targets.map((t) => ({ key: t.mc, label: t.mc }))}
            current={mc}
            onChange={setMc}
          />
          的
          <SelectMenu
            label="加载器"
            options={loaders.map((l) => ({ key: l, ...loaderInfo(l) }))}
            current={loader ?? ""}
            onChange={setLoader}
          />
          <span>
            版<b className={styles.pickerBrand}>言出法随</b>
          </span>
          {releases.length > 0 && (
            <SelectMenu
              label="言出法随版本"
              options={versions.map((v) => ({ key: v, label: v }))}
              current={version ?? ""}
              onChange={pickVersion}
            />
          )}
        </fieldset>

        <div className={styles.file}>
          {variants.length > 0 && loader ? (
            <ReleaseFile builds={variants} loader={loader} />
          ) : (
            <p className={`empty ${styles.empty}`}>这个组合还没有发布版本。</p>
          )}
          <footer className={styles.fileFoot}>
            <p>
              言出法随同步发布于{" "}
              {PLATFORMS.map((p, i) => (
                <Fragment key={p.key}>
                  {i > 0 && " 与 "}
                  <a className={styles.brandLink} href={p.url} target="_blank" rel="noopener">
                    <BrandIcon brand={p} className={styles.brandIcon} />
                    {p.label}
                  </a>
                </Fragment>
              ))}
              。由于上述平台需对新版本进行审核，其上架时间通常晚于本站。
            </p>
          </footer>
        </div>
      </section>

      {releases.length > 0 && (
        <section className={`rise-in ${styles.log}`} aria-labelledby="changelog-title">
          <header className={styles.sectionHead}>
            <h2 id="changelog-title">更新日志</h2>
            <span>{releases.length} 个版本</span>
          </header>
          <Accordion
            open={isOpen}
            onToggle={toggle}
            items={releases.map((b, index) => ({
              key: b.id,
              head: <LogHead build={b} latest={index === 0} />,
              content: <LogBody build={b} />,
            }))}
          />
        </section>
      )}

      <section className={`rise-in ${styles.dev}`} aria-labelledby="dev-title">
        <header className={styles.sectionHead}>
          <h2 id="dev-title">实时构建</h2>
          <span>每个 MC 版本只保留最近 {data.buildsKept} 次</span>
        </header>
        <p className={styles.sectionDesc}>
          实时构建是
          <a className={styles.brandLink} href={GITHUB.url} target="_blank" rel="noopener">
            <BrandIcon brand={GITHUB} className={styles.brandIcon} />
            代码仓库
          </a>
          每次提交后自动打出的包，带着还没正式发布的改动，可能不稳定。适合想尝鲜的玩家，使用前请务必备份存档。
        </p>
        <div className={styles.devCard}>
          {data.builds.length > 0 ? (
            <ul className={styles.devList}>
              {data.builds.map((build, index) => (
                <DevRow key={build.id} build={build} now={data.now} latest={index === 0} />
              ))}
            </ul>
          ) : (
            <p className={`empty ${styles.empty}`}>还没有实时构建。</p>
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * 选中的版本号的文件框：左边拨渠道，中间是这个渠道的文件名（换渠道时现场「生成」新文件名）、大小和日期，右边下载；
 * 文件名和下载按钮之间的空地上，一个高度模糊的品牌方块极慢地自转、漂移，像一团光。底色从左往右一层很淡的渠道色，跟着渠道变。
 * 拨过的渠道换版本后还留着；新版本没发这个渠道，就落到它发过的最稳定的那个。
 */
function ReleaseFile({ builds, loader }: { builds: readonly ModRelease[]; loader: string }) {
  const [chosen, setChosen] = useState<Channel | undefined>();
  const build = builds.find((b) => b.channel === chosen) ?? builds[0];
  const file = build && fileOf(build, loader);
  const name = useScramble(file?.name ?? "");
  if (!build || !file) return null;
  return (
    <div className={styles.fileBody} data-channel={build.channel}>
      <ChannelSwitch
        label="发布渠道"
        // 越稳定越靠下：Release 垫底，像台阶一样往上越来越新
        options={CHANNEL_ORDER.toReversed().map((c) => ({
          key: c,
          label: CHANNEL_LABEL[c],
          disabled: !builds.some((b) => b.channel === c),
        }))}
        current={build.channel}
        onChange={setChosen}
      />
      <div className={styles.fileInfo}>
        <span className={styles.fileName} aria-hidden="true">
          {name}
        </span>
        <span className="vh">{file.name}</span>
        <span className={styles.fileMeta}>
          {formatBytes(file.size)} · {formatDate(build.publishedAt)} 发布
        </span>
      </div>
      <div className={styles.fileStage} aria-hidden="true">
        <Mark className={styles.fileGlow} />
      </div>
      <DownloadButton
        href={file.url}
        label={`下载 ${build.version}${build.channel === "release" ? "" : ` ${CHANNEL_LABEL[build.channel]}`}`}
      />
    </div>
  );
}

/**
 * 一次实时构建（照 21st.dev 的 Prompt Versions）：左边一个提交图标；上行是提交号（链到 GitHub）、最新、MC 版本和时间，
 * 下行是原样的提交标题；右边每个加载器一个下载（logo + 名字，悬停看文件名和大小）。
 */
function DevRow({ build, now, latest }: { build: ModBuild; now: Date; latest: boolean }) {
  return (
    <li data-latest={latest || undefined}>
      <GitCommitHorizontal className={styles.devIcon} size={16} aria-hidden="true" />
      <div className={styles.devMain}>
        <div className={styles.devMeta}>
          <a className={styles.devSha} href={`${GITHUB.url}/commit/${build.commit}`} target="_blank" rel="noopener">
            {build.commit.slice(0, 9)}
          </a>
          {latest && <Tag tone="accent">最新</Tag>}
          <span>Minecraft {build.mc}</span>
          <time dateTime={build.publishedAt.toISOString()} title={formatDate(build.publishedAt)}>
            {formatRelative(build.publishedAt, now)}
          </time>
        </div>
        <p className={styles.devMessage}>{build.message}</p>
      </div>
      <div className={styles.devDownloads}>
        {build.files.map((file) => {
          const info = loaderInfo(file.loader);
          return (
            <a
              key={file.loader}
              className={styles.devDownload}
              href={file.url}
              download
              title={`${file.name} · ${formatBytes(file.size)}`}
              aria-label={`下载 ${file.name}（${formatBytes(file.size)}）`}
            >
              {info.icon ? (
                // biome-ignore lint/performance/noImgElement: 14px 的官方小图标，原图直接用，用不着 next/image
                <img className={styles.devLoaderIcon} src={info.icon} alt="" width={14} height={14} />
              ) : (
                <Download size={14} aria-hidden="true" />
              )}
              {info.label}
            </a>
          );
        })}
      </div>
    </li>
  );
}

/** 更新日志一条的标题行：版本号、渠道、最新、日期 */
function LogHead({ build, latest }: { build: ModRelease; latest: boolean }) {
  return (
    <span className={styles.logHeadRow}>
      <span className={styles.logVersion}>{build.version}</span>
      <ChannelBadge channel={build.channel} />
      {latest && <Tag tone="accent">最新</Tag>}
      <time className={styles.logDate} dateTime={build.publishedAt.toISOString()}>
        {formatDate(build.publishedAt)}
      </time>
    </span>
  );
}

/** 更新日志一条的内容：发版流程生成的 Markdown，服务端已经渲染好 */
function LogBody({ build }: { build: ModRelease }) {
  return <div className={styles.changelog}>{build.changelog}</div>;
}

function ChannelBadge({ channel }: { channel: Channel }) {
  return channel === "release" ? null : <Tag tone={CHANNEL_TONE[channel]}>{CHANNEL_LABEL[channel]}</Tag>;
}

/** 全站的小标签（site.css 的 .tag） */
function Tag({ tone, children }: { tone: TagTone; children: string }) {
  return (
    <span className="tag" data-tone={tone === "neutral" ? undefined : tone}>
      {children}
    </span>
  );
}
