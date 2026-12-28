/**
 * releases 对外发布的事件，进操作日志。payload 只放能原样存成 JSON 的值。
 */
export interface ReleasesEvents {
  /** 发了一个版本（或给已有的版本补上了加载器）。source 是谁发的：CI 运行的网址，或「命令行」 */
  "releases.published": {
    releaseId: string;
    mc: string;
    version: string;
    channel: string;
    commit: string;
    loaders: string[];
    source: string;
  };
  "releases.withdrawn": { releaseId: string; mc: string; version: string; channel: string; reason: string };
  /** 改了已发版本的更新日志：发版流程重新登记时更正，或者运维改写 */
  "releases.changelog_edited": { releaseId: string; mc: string; version: string; channel: string };
}

/** 操作日志里显示的名称 */
export const releasesEventLabels: Record<keyof ReleasesEvents, string> = {
  "releases.published": "发布模组版本",
  "releases.withdrawn": "撤回模组版本",
  "releases.changelog_edited": "改写模组版本的更新日志",
};
