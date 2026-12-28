import type { Metadata } from "next";
import { connection } from "next/server";
import { DownloadCenter } from "@/components/download/DownloadCenter";
import styles from "@/components/download/download.module.css";
import { PageHero } from "@/components/site/PageHero";
import { downloadData } from "@/server/releases";

export const metadata: Metadata = {
  title: "下载模组 · 言出法随",
  description: "下载言出法随（Numen）模组：各个 Minecraft 版本和加载器的正式版与测试版。",
};

export default async function DownloadPage() {
  // 每次请求现查发版记录（构建时连不上数据库）；页面由 CDN 缓存一分钟，新发的版本一分钟内出现
  await connection();
  const data = await downloadData();
  return (
    <main className={`gutter ${styles.page}`}>
      <div className="wrap">
        <PageHero
          wordmark="DOWNLOAD"
          label="下载模组"
          intro="本页提供言出法随的官方下载。请根据所用的 Minecraft 版本与模组加载器选择对应文件，并将其置于游戏目录下的 mods 文件夹中。新版本将率先于本站发布。"
        />
        <DownloadCenter data={data} />
      </div>
    </main>
  );
}
