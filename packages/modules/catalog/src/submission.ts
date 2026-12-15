import { type Problem, problem } from "./kinds/types";
import { compareVersions, isValidVersion } from "./semver";

/** 发布时可选的许可证，由组装入口配置 */
export interface License {
  /** SPDX 标识，如 CC-BY-4.0；保留所有权利用 ARR */
  key: string;
  label: string;
  /** 一句大白话：别人可以怎么用 */
  summary: string;
}

/** 版本号的规矩：主.次.修订，并且比这个资源已有的所有版本都大（previous 是其中最大的，新资源为 null） */
export function checkVersion(version: string, previous: string | null): Problem | null {
  if (!isValidVersion(version)) return problem("version", "版本号要写成 主.次.修订，如 1.0.0");
  if (previous && compareVersions(version, previous) <= 0) return problem("version", `版本号要比已有的 ${previous} 大`);
  return null;
}
