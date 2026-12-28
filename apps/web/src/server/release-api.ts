import "server-only";
import { AppError, type CiCaller } from "@numen/kernel";

/**
 * 模组仓库一条分支一个 MC 版本，各自发版：哪条分支的工作流只能发它自己的 MC 版本，
 * 提交也只能是这次运行所在的提交（ADR releases 0001）
 */
export function assertCallerMayPublish(caller: CiCaller, mc: string, commit?: string) {
  if (caller.branch !== mc) {
    throw new AppError(
      "forbidden",
      "releases.branch_mismatch",
      `这次运行在 ${caller.branch ?? "非分支"} 上，不能发 MC ${mc}`,
    );
  }
  if (commit !== undefined && commit !== caller.commit) {
    throw new AppError("forbidden", "releases.commit_mismatch", "提交号和这次运行的提交不一致");
  }
}
