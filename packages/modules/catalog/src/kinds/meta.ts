import { isValidResourceName, SUMMARY_MAX, TITLE_MAX } from "../names";
import type { PublishInput, ResourceMeta } from "./types";

/** 元信息完全由表单提供的类型（人设、插件）共用的检查 */
export function metaFromInput(
  input: PublishInput,
  fallbackTitle?: string,
): { ok: true; meta: ResourceMeta } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const name = input.name?.trim() ?? "";
  if (!isValidResourceName(name)) problems.push("短名需要 2–64 位小写字母、数字、- 或 _，首尾是字母或数字");
  const title = input.title?.trim() || fallbackTitle || "";
  if (!title) problems.push("要填显示名");
  else if (title.length > TITLE_MAX) problems.push(`显示名不能超过 ${TITLE_MAX} 个字`);
  const summary = input.summary?.trim() ?? "";
  if (!summary) problems.push("要写一句简介");
  else if (summary.length > SUMMARY_MAX) problems.push(`简介不能超过 ${SUMMARY_MAX} 个字`);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, meta: { name, title, summary } };
}
