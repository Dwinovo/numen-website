"use client";
import { Download, GitCommitHorizontal } from "lucide-react";
import { Fragment, useState } from "react";
import { formatBytes, formatDate, formatRelative } from "@/components/catalog/format";
import { Accordion } from "@/components/site/Accordion";
import { Mark } from "@/components/site/Brand";
import { BrandIcon, GITHUB, PLATFORMS } from "@/components/site/brands";
import { DownloadButton } from "@/components/site/DownloadButton";
import { GITHUB_URL } from "@/components/site/links";
import { SelectMenu } from "@/components/site/SelectMenu";
import { useScramble } from "@/components/site/useScramble";
import { ChannelSwitch } from "./ChannelSwitch";
import styles from "./download.module.css";
import type { ChangeKind, Channel, DownloadData, Loader, ModBuild, ModFile } from "./types";

type TagTone = "neutral" | "solid" | "accent" | "info" | "success" | "warning" | "destructive";

/**
 * 加载器的名字和 logo（public/images/loaders）。logo 都取自各自官方的仓库：
 * NeoForge 是 neoforged/NeoForge 的 .idea/icon.svg，Fabric 是 FabricMC/fabric-docs 的 public/favicon.png，
 * Forge 是 MinecraftForge/MinecraftForge 的 docs/assets/Forge_logo.svg 里的铁砧（深色模式换成浅色，不然看不见）
 */
const LOADERS: Record<Loader, { label: string; icon: string }> = {
  fabric: { label: "Fabric", icon: "/images/loaders/fabric.png" },
  neoforge: { label: "NeoForge", icon: "/images/loaders/neoforge.svg" },
  forge: { label: "Forge", icon: "/images/loaders/forge.svg" },
};
/** 渠道名照 Modrinth / CurseForge 的叫法用英文，玩家看惯了 */
const CHANNEL_LABEL: Record<Channel, string> = { release: "Release", beta: "Beta", alpha: "Alpha", dev: "Dev" };
/** 同一版本的几个渠道排列的先后：越稳定越靠前，位置固定，不随发布先后变 */
const CHANNEL_ORDER: readonly Channel[] = ["release", "beta", "alpha"];
/** 渠道的颜色：Release 绿、Beta 蓝、Alpha 琥珀、Dev 灰。Release 是常态，只在要和别的渠道并排挑的时候才打标签 */
const CHANNEL_TONE: Record<Channel, TagTone> = { release: "success", beta: "info", alpha: "warning", dev: "neutral" };
/** 改动种类的标签：新功能深色实心，改进蓝、修复绿，不兼容红色实心（同参考的 New / Improved / Fixed / Breaking） */
const CHANGE_TAG: Record<ChangeKind, { label: string; tone: TagTone }> = {
  feat: { label: "新功能", tone: "solid" },
  improve: { label: "改进", tone: "info" },
  fix: { label: "修复", tone: "success" },
  breaking: { label: "不兼容", tone: "destructive" },
};

/** 这次构建里这个加载器的文件 */
const fileOf = (b: ModBuild, loader: Loader) => b.files.find((f) => f.loader === loader);

/**
 * 下载页的主体，从上到下三块（照 Node.js 的下载页）：
 * 1. 发布版本：一句话选好「适用于 Minecraft 几的什么加载器版言出法随几」，下面一个框里是这个文件和下载按钮；
 *    下拉只选到版本号；文件框左边拨渠道（这个版本没发的渠道变灰），中间是这个渠道的文件，右边下载；
 * 2. 实时构建：模组仓库每次提交自动打的包，同一个 MC 版本和加载器；
 * 3. 更新日志：这个组合的全部发布版本，从新到旧；上面选了哪个版本，就只展开哪个。
 * 文件都在 CDN 上，按钮直接链过去；页面被 CDN 缓存，选择只在浏览器里做，不改地址。
 */
export function DownloadCenter({ data, now }: { data: DownloadData; now: Date }) {
  // 默认选最近一次发版的 MC 版本
  const [mc, setMc] = useState(data.releases[0]?.mc ?? data.targets[0]?.mc ?? "");
  const loaders = data.targets.find((t) => t.mc === mc)?.loaders ?? [];
  const [chosenLoader, setLoader] = useState<Loader | undefined>(loaders[0]);
  // 换了 MC 版本、原来的加载器那边没有时，落到第一个
  const loader = chosenLoader && loaders.includes(chosenLoader) ? chosenLoader : loaders[0];
  const [chosenVersion, setVersion] = useState<string | undefined>();
  // 更新日志里点过开关的条目。默认只开选中版本的几条，点一下就和默认反过来
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());

  const ofTarget = (pool: readonly ModBuild[]) =>
    pool.filter((b) => b.mc === mc && loader !== undefined && fileOf(b, loader) !== undefined);
  const releases = ofTarget(data.releases);
  const devBuilds = ofTarget(data.devBuilds);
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
            options={loaders.map((l) => ({ key: l, ...LOADERS[l] }))}
            current={loader ?? ""}
            onChange={(key) => setLoader(key as Loader)}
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
            <p className={`empty ${styles.empty}`}>这个组合还没有发布版本，可以看看下面的实时构建。</p>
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

      <section id="dev" className={`rise-in ${styles.dev}`} aria-labelledby="dev-title">
        <header className={styles.sectionHead}>
          <h2 id="dev-title">实时构建</h2>
        </header>
        <p className={styles.sectionDesc}>
          由最新的
          <a className={styles.brandLink} href={GITHUB.url} target="_blank" rel="noopener">
            <BrandIcon brand={GITHUB} className={styles.brandIcon} />
            代码仓库
          </a>
          实时构建模组文件，适合尝鲜，使用前请务必备份。
        </p>
        <div className={styles.devCard}>
          {devBuilds.length > 0 && loader ? (
            <ul className={styles.devList}>
              {devBuilds.map((b, index) => {
                const file = fileOf(b, loader);
                return file && <DevRow key={b.id} build={b} file={file} now={now} latest={index === 0} />;
              })}
            </ul>
          ) : (
            <p className={`empty ${styles.empty}`}>这个组合还没有实时构建。</p>
          )}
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
function ReleaseFile({ builds, loader }: { builds: readonly ModBuild[]; loader: Loader }) {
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

/** 更新日志一条的标题行：版本号、渠道、最新、有不兼容改动时一个红标签、日期 */
function LogHead({ build, latest }: { build: ModBuild; latest: boolean }) {
  return (
    <span className={styles.logHeadRow}>
      <span className={styles.logVersion}>{build.version}</span>
      <ChannelBadge channel={build.channel} />
      {latest && <Tag tone="accent">最新</Tag>}
      {build.changelog.some((g) => g.kind === "breaking") && <Tag tone="destructive">不兼容</Tag>}
      <time className={styles.logDate} dateTime={build.publishedAt.toISOString()}>
        {formatDate(build.publishedAt)}
      </time>
    </span>
  );
}

/** 更新日志一条的内容：一条改动一行，前面一个种类标签 */
function LogBody({ build }: { build: ModBuild }) {
  return (
    <ul className={styles.changes}>
      {build.changelog.flatMap((group) =>
        group.items.map((item) => (
          <li key={`${group.kind}-${item}`}>
            <Tag tone={CHANGE_TAG[group.kind].tone}>{CHANGE_TAG[group.kind].label}</Tag>
            <span>{item}</span>
          </li>
        )),
      )}
    </ul>
  );
}

/**
 * 一个实时构建（照 21st.dev 的 Prompt Versions）：左边一个提交图标；上行是提交号（链到 GitHub）、最新、时间和大小，
 * 下行是原样的提交说明；右边下载。
 */
function DevRow({ build, file, now, latest }: { build: ModBuild; file: ModFile; now: Date; latest: boolean }) {
  return (
    <li data-latest={latest || undefined}>
      <GitCommitHorizontal className={styles.devIcon} size={16} aria-hidden="true" />
      <div className={styles.devMain}>
        <div className={styles.devMeta}>
          <a className={styles.devSha} href={`${GITHUB_URL}/commit/${build.commit.sha}`}>
            {build.commit.sha}
          </a>
          {latest && <Tag tone="accent">最新</Tag>}
          <time dateTime={build.publishedAt.toISOString()} title={formatDate(build.publishedAt)}>
            {formatRelative(build.publishedAt, now)}
          </time>
          <span>{formatBytes(file.size)}</span>
        </div>
        <p className={styles.devMessage}>{build.commit.message}</p>
      </div>
      <a className={styles.devDownload} href={file.url} download aria-label={`下载 ${file.name}`}>
        <Download size={16} aria-hidden="true" />
      </a>
    </li>
  );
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
