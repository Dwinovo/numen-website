import "server-only";
import { AppError, type CiCaller } from "@numen/kernel";
import { CHANNELS, type Channel, isBuildChannel } from "@numen/releases";
import { container } from "./container";

interface Publisher {
  /** 允许的工作流（配置里的写法）；没配就是不收 */
  workflow: string | undefined;
  /** 只认这几种触发方式；不给就不限 */
  events?: readonly string[];
}

/**
 * 哪个工作流能登记哪类渠道（ADR releases 0004）：正式渠道只认发版工作流；
 * 实时构建只认构建工作流里 push 触发的运行（同一个工作流也跑 PR 和手动运行，那些不算）
 */
function publisherOf(channel: Channel): Publisher {
  const { env } = container();
  return isBuildChannel(channel)
    ? { workflow: env.RELEASE_GITHUB_BUILD_WORKFLOW, events: ["push"] }
    : { workflow: env.RELEASE_GITHUB_WORKFLOW };
}

const accepts = (publisher: Publisher, caller: CiCaller) =>
  publisher.workflow === caller.workflow && (!publisher.events || publisher.events.includes(caller.event));

/**
 * 模组仓库一条分支一个 MC 版本，各自发版：哪条分支的工作流只能发它自己的 MC 版本，
 * 提交也只能是这次运行所在的提交（ADR releases 0001）；渠道要是这个工作流能登记的。
 * 申请上传地址时还不知道渠道，只要这次运行能登记某一类渠道就行
 */
export function assertCallerMayPublish(caller: CiCaller, target: { mc: string; channel?: Channel; commit?: string }) {
  if (caller.branch !== target.mc) {
    throw new AppError(
      "forbidden",
      "releases.branch_mismatch",
      `这次运行在 ${caller.branch ?? "非分支"} 上，不能发 MC ${target.mc}`,
    );
  }
  if (target.commit !== undefined && target.commit !== caller.commit) {
    throw new AppError("forbidden", "releases.commit_mismatch", "提交号和这次运行的提交不一致");
  }
  const allowed =
    target.channel !== undefined
      ? accepts(publisherOf(target.channel), caller)
      : CHANNELS.some((c) => accepts(publisherOf(c), caller));
  if (!allowed) {
    throw new AppError(
      "forbidden",
      "releases.workflow_not_allowed",
      target.channel !== undefined
        ? `这个工作流（${caller.event} 触发）不能登记 ${target.channel} 渠道`
        : `这个工作流（${caller.event} 触发）不能登记`,
    );
  }
}
