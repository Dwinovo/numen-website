import { AppError } from "@numen/kernel";

/**
 * 资源短名：出现在网址和游戏里的安装目录名（/skills/作者/短名），
 * 小写字母、数字、- 和 _，2–64 位，首尾是字母或数字。同一作者同一类型下唯一。
 */
const PATTERN = /^[a-z0-9](?:[a-z0-9_-]{0,62}[a-z0-9])$/;

export const isValidResourceName = (name: string) => PATTERN.test(name);

export function normalizeResourceName(input: string): string {
  const name = input.trim().toLowerCase();
  if (!isValidResourceName(name)) {
    throw new AppError(
      "invalid",
      "catalog.name_invalid",
      "短名需要 2–64 位，只能包含小写字母、数字、- 和 _，首尾必须是字母或数字",
    );
  }
  return name;
}

/** 列表卡片上的简介最多这么长 */
export const SUMMARY_MAX = 200;
export const TITLE_MAX = 40;
