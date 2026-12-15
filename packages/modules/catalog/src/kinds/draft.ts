import { checkLinks } from "./links";
import { metaFromInput } from "./meta";
import { checkPackageFiles } from "./package";
import type {
  LinkKind,
  PackageFile,
  PackageInspection,
  PackageKind,
  Problem,
  PublishInput,
  ResourceLink,
  ResourceMeta,
  TextFile,
} from "./types";

/**
 * 一次提交里和资源类型有关的全部检查。发布表单在浏览器里边填边跑，提交时服务器再跑一遍同一个函数，
 * 两边的结果和措辞一样。版本号、许可证和资源已有的状态由 catalog 在记录时检查（见 submission.ts）。
 */
export interface PackageDraftCheck {
  problems: Problem[];
  /** 通过通用检查的文件（路径已规范化、已解码成文本） */
  files: TextFile[];
  /** 能确定时才有：文件和内容都没问题，也就是 problems 为空 */
  meta: PackageInspection | null;
}

export function checkPackageDraft(
  kind: PackageKind,
  draft: { input: PublishInput; files: readonly PackageFile[] },
): PackageDraftCheck {
  const checked = checkPackageFiles(kind.limits, draft.files);
  // 文件本身不合格时不再看内容，免得同一个原因报两遍
  if (!checked.ok) return { problems: checked.problems, files: [], meta: null };
  const inspected = kind.inspect(checked.files, draft.input);
  return inspected.ok
    ? { problems: [], files: checked.files, meta: inspected.meta }
    : { problems: inspected.problems, files: checked.files, meta: null };
}

export interface LinkDraftCheck {
  problems: Problem[];
  /** 去掉首尾空白后的链接 */
  links: ResourceLink[];
  /** 表单填的元信息没问题时就有，和链接对不对无关（发布表单据此分步显示） */
  meta: ResourceMeta | null;
}

export function checkLinkDraft(
  kind: LinkKind,
  draft: { input: PublishInput; links: readonly ResourceLink[] },
): LinkDraftCheck {
  const links = draft.links.map((l) => ({ platform: l.platform, url: l.url.trim() }));
  const meta = metaFromInput(draft.input);
  const problems = [...(meta.ok ? [] : meta.problems), ...checkLinks(kind, links)];
  return { problems, links, meta: meta.ok ? meta.meta : null };
}
