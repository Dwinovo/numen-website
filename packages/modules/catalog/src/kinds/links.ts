import { type LinkKind, type Problem, problem, type ResourceLink } from "./types";

/** 检查插件这类「只有外链」的资源：数量、https、域名和所选平台一致、不重复。问题标在对应的平台上。 */
export function checkLinks(kind: LinkKind, links: readonly ResourceLink[]): Problem[] {
  const problems: Problem[] = [];
  if (links.length === 0) problems.push(problem("links", "至少要有一个链接"));
  if (links.length > kind.maxLinks) problems.push(problem("links", `最多 ${kind.maxLinks} 个链接`));
  const seen = new Set<string>();
  for (const link of links) {
    const platform = kind.platforms.find((p) => p.key === link.platform);
    if (!platform) {
      problems.push(problem("links", `不支持的平台：${link.platform}`, link.platform));
      continue;
    }
    const bad = (message: string) => problems.push(problem("links", message, platform.key));
    let url: URL;
    try {
      url = new URL(link.url);
    } catch {
      bad(`${platform.label} 的链接格式不对`);
      continue;
    }
    if (url.protocol !== "https:") bad(`${platform.label} 的链接必须是 https`);
    if (!platform.hosts.includes(url.hostname)) bad(`${platform.label} 的链接必须在 ${platform.hosts.join(" 或 ")} 上`);
    if (seen.has(link.platform)) bad(`${platform.label} 的链接重复了`);
    seen.add(link.platform);
  }
  return problems;
}
