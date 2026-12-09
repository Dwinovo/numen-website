import type { Metadata } from "next";
import { DownloadCenter } from "@/components/download/DownloadCenter";
import styles from "@/components/download/download.module.css";
import { SAMPLE_DOWNLOADS } from "@/components/download/sample";
import { PageHero } from "@/components/site/PageHero";

export const metadata: Metadata = {
  title: "下载模组 · 言出法随",
  description: "下载言出法随（Numen）模组：各个 Minecraft 版本和加载器的正式版、测试版和实时构建。",
};

export default function DownloadPage() {
  // 设计预览：先用样例数据，接上发布模块后改为从服务端查
  const data = SAMPLE_DOWNLOADS;
  return (
    <main className={`gutter ${styles.page}`}>
      <div className="wrap">
        <PageHero
          wordmark="DOWNLOAD"
          label="下载模组"
          intro="本页提供言出法随的官方下载。请根据所用的 Minecraft 版本与模组加载器选择对应文件，并将其置于游戏目录下的 mods 文件夹中。新版本将率先于本站发布。"
        />
        <DownloadCenter data={data} now={new Date()} />
      </div>
    </main>
  );
}
