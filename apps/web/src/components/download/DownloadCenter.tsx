"use client";
import { Fragment, useState } from "react";
import { formatBytes, formatDate } from "@/components/catalog/format";
import { Accordion } from "@/components/site/Accordion";
import { Mark } from "@/components/site/Brand";
import { BrandIcon, PLATFORMS } from "@/components/site/brands";
import { DownloadButton } from "@/components/site/DownloadButton";
import { SelectMenu } from "@/components/site/SelectMenu";
import { useScramble } from "@/components/site/useScramble";
import { ChannelSwitch } from "./ChannelSwitch";
import styles from "./download.module.css";
import { loaderInfo } from "./loaders";
import type { Channel, DownloadData, ModRelease } from "./types";

type TagTone = "neutral" | "solid" | "accent" | "info" | "success" | "warning" | "destructive";

/** 渠道名照 Modrinth / CurseForge 的叫法用英文，玩家看惯了 */
const CHANNEL_LABEL: Record<Channel, string> = { release: "Release", beta: "Beta", alpha: "Alpha" };
/** 同一版本的几个渠道排列的先后：越稳定越靠前，位置固定，不随发布先后变 */
const CHANNEL_ORDER: readonly Channel[] = ["release", "beta", "alpha"];
/** 渠道的颜色：Release 绿、Beta 蓝、Alpha 琥珀。Release 是常态，只在要和别的渠道并排挑的时候才打标签 */
const CHANNEL_TONE: Record<Channel, TagTone> = { release: "success", beta: "info", alpha: "warning" };

/** 这次发版里这个加载器的文件 */
const fileOf = (b: ModRelease, loader: string) => b.files.find((f) => f.loader === loader);

/**
 * 下载页的主体，从上到下两块（照 Node.js 的下载页）：
 * 1. 发布版本：一句话选好「适用于 Minecraft 几的什么加载器版言出法随几」，下面一个框里是这个文件和下载按钮；
 *    下拉只选到版本号；文件框左边拨渠道（这个版本没发的渠道变灰），中间是这个渠道的文件，右边下载；
 * 2. 更新日志：这个组合的全部发布版本，从新到旧；上面选了哪个版本，就只展开哪个。
 * 有哪些 MC 版本、加载器、版本全从发版记录来（server/releases.tsx）。文件都在 CDN 上，按钮直接链过去；
 * 页面被 CDN 缓存，选择只在浏览器里做，不改地址。
 * 模组仓库每次提交自动打包的「实时构建」等那边有了流程再加回来（git 历史里有原来的设计）。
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
