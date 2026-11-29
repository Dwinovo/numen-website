import type { LinkKind, ResourceLink } from "./types";

/** 检查插件这类「只有外链」的资源：数量、https、域名和所选平台一致、不重复。 */
export function checkLinks(kind: LinkKind, links: readonly ResourceLink[]): string[] {
  const problems: string[] = [];
  if (links.length === 0) problems.push("至少要有一个链接");
  if (links.length > kind.maxLinks) problems.push(`最多 ${kind.maxLinks} 个链接`);
  const seen = new Set<string>();
  for (const link of links) {
    const platform = kind.platforms.find((p) => p.key === link.platform);
    if (!platform) {
      problems.push(`不支持的平台：${link.platform}`);
      continue;
    }
    let url: URL;
    try {
      url = new URL(link.url);
    } catch {
      problems.push(`${platform.label} 的链接格式不对`);
      continue;
    }
    if (url.protocol !== "https:") problems.push(`${platform.label} 的链接必须是 https`);
    if (!platform.hosts.includes(url.hostname)) {
      problems.push(`${platform.label} 的链接必须在 ${platform.hosts.join(" 或 ")} 上`);
    }
    if (seen.has(link.platform)) problems.push(`${platform.label} 的链接重复了`);
    seen.add(link.platform);
  }
  return problems;
}
