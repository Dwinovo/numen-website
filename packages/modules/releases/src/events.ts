/**
 * releases 对外发布的事件，进操作日志。payload 只放能原样存成 JSON 的值。
 */
export interface ReleaseFilesPayload {
  releaseId: string;
  mc: string;
  version: string;
  channel: string;
  /** 发布版本号（0.1.8-beta、0.1.8-dev+f255b6ef3）。12-29 之前的事件没有 */
  label?: string;
  commit: string;
  /** 这次新加的加载器 */
  loaders: string[];
  source: string;
}

interface ReleaseRef {
  releaseId: string;
  mc: string;
  version: string;
  channel: string;
  /** 12-29 之前的事件没有 */
  label?: string;
}

export interface ReleasesEvents {
  /** 发了一个新版本或一次实时构建（channel 是构建渠道）。source 是谁发的：CI 运行的网址，或「命令行」 */
  "releases.published": ReleaseFilesPayload;
  /** 给已经发过的版本补上了加载器 */
  "releases.loaders_added": ReleaseFilesPayload;
  /** 撤回，或者旧的实时构建被清掉（reason 写明） */
  "releases.withdrawn": ReleaseRef & { reason: string };
  /** 改了已发版本的更新日志：发版流程重新登记时更正，或者运维改写 */
  "releases.changelog_edited": ReleaseRef;
}

/** 操作日志里显示的名称 */
export const releasesEventLabels: Record<keyof ReleasesEvents, string> = {
  "releases.published": "发布模组版本",
  "releases.loaders_added": "模组版本补加载器",
  "releases.withdrawn": "撤回模组版本",
  "releases.changelog_edited": "改写模组版本的更新日志",
};
