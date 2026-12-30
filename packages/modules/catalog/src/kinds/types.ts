/**
 * 资源类型（技能、人设、插件……）的定义。浏览、版本、审核、下载这些通用流程只认这里的接口，
 * 不按具体类型写分支；加一种新资源，只要再写一个实现并在组装入口注册。
 *
 * 按「交付方式」分两大类，通用代码只在这一层区分：
 * - package：一组文本文件，按类型交付压缩包或单文件（技能、人设）
 * - link：只有外链，不托管文件（插件，指向 Modrinth / CurseForge 等）
 */

/**
 * 发布表单上的一个字段怎么填：required 必填；optional 选填，不填时用 fallback；
 * derived 不用填，取自 fallback。和 inspect / 元信息检查的规则一致。
 */
export interface FieldRule {
  use: "required" | "optional" | "derived";
  /** 不填时用什么，或者取自哪里，是个名词短语：「短名」「文件名」「SKILL.md 的 description」 */
  fallback?: string;
}

/** 一次提交里的各项，问题标在哪一项上：发布表单把问题显示在对应的位置，提交前检查按它分组 */
export type ProblemField = "files" | "links" | "name" | "title" | "summary" | "version" | "license";

/** 一条不合格的原因 */
export interface Problem {
  field: ProblemField;
  message: string;
  /** 具体是哪个文件（上传时的路径）或哪个平台（key） */
  key?: string;
}

export const problem = (field: ProblemField, message: string, key?: string): Problem =>
  key === undefined ? { field, message } : { field, message, key };

interface KindBase {
  /** 稳定的英文标识，存进数据库，如 `skill` */
  key: string;
  /** 显示名，如「技能」 */
  label: string;
  /** 网址里的段，如 `skills` → /skills/作者/名称 */
  pathSegment: string;
  /** 一句话介绍（页面描述、发布表单上用） */
  description: string;
  /** 列表页顶部的大字，用像素字体显示（只有 ASCII），如 `SKILLS` */
  wordmark: string;
  /** 列表页顶部的一段介绍：这类资源是什么。取自文档里对它的定义（content/docs），两边说法一致 */
  intro: string;
  /** 发布表单上短名、显示名、简介三项各自怎么填 */
  fields: { name: FieldRule; title: FieldRule; summary: FieldRule };
}

/** 上传的一个文件。路径用 `/` 分隔，相对于资源根目录。 */
export interface PackageFile {
  path: string;
  bytes: Uint8Array;
}

/** 解码成文本后的文件，交给类型做内容检查 */
export interface TextFile {
  path: string;
  text: string;
}

/** 发布者在表单里填的信息；哪些必填由类型决定 */
export interface PublishInput {
  name?: string | undefined;
  title?: string | undefined;
  summary?: string | undefined;
}

/** 类型从文件和表单里得出的元信息 */
export interface ResourceMeta {
  /** 网址里的短名 */
  name: string;
  title: string;
  summary: string;
}

export interface PackageInspection extends ResourceMeta {
  /** 详情页当说明文档渲染的文件 */
  readmePath: string;
}

export interface PackageLimits {
  maxFiles: number;
  maxFileBytes: number;
  maxTotalBytes: number;
  /** 允许的扩展名（小写，带点），只允许文本 */
  extensions: readonly string[];
}

export interface PackageKind extends KindBase {
  delivery: "package";
  limits: PackageLimits;
  /**
   * 检查内容并得出元信息。通用的路径、大小、扩展名、编码检查已经做过了，这里只管本类型的规矩。
   * 不合格时把所有问题一起返回，免得作者改一个报一个。
   */
  inspect(
    files: readonly TextFile[],
    input: PublishInput,
  ): { ok: true; meta: PackageInspection } | { ok: false; problems: Problem[] };
  /** 相对于游戏目录的安装位置，ZIP 自带根目录。 */
  install: { directory: string } & (
    | { format: "zip"; archiveRoot(name: string): string }
    | { format: "markdown"; fileName(name: string): string }
  );
}

export interface LinkPlatform {
  key: string;
  label: string;
  /** 链接的域名必须是这几个之一 */
  hosts: readonly string[];
}

export interface ResourceLink {
  platform: string;
  url: string;
}

export interface LinkKind extends KindBase {
  delivery: "link";
  platforms: readonly LinkPlatform[];
  maxLinks: number;
}

export type ResourceKind = PackageKind | LinkKind;
