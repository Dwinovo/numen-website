import { AppError } from "@numen/kernel";

/**
 * 网站短名由 2–64 位小写字母、数字、- 和 _ 组成，首尾是字母或数字。
 * 技能和人设分别全站占名，只有技能用短名作为安装目录。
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
