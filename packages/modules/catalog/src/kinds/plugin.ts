import type { LinkKind } from "./types";

/**
 * 插件：给智能体注册新 Lua API 的模组（jar）。站上不托管 jar（恶意代码风险），
 * 只收录到 Modrinth / CurseForge / GitHub / MC 百科的链接。
 */
export const pluginKind: LinkKind = {
  key: "plugin",
  label: "插件",
  pathSegment: "plugins",
  description: "给智能体加新本领的模组，链接到原发布页下载",
  wordmark: "PLUGINS",
  intro: "插件是连接其他模组与言出法随的桥梁。它向智能体注册新的 Lua API，让智能体能做到原版交互做不到的事。",
  delivery: "link",
  fields: { name: { use: "required" }, title: { use: "required" }, summary: { use: "required" } },
  maxLinks: 5,
  platforms: [
    { key: "modrinth", label: "Modrinth", hosts: ["modrinth.com"] },
    { key: "curseforge", label: "CurseForge", hosts: ["www.curseforge.com", "curseforge.com"] },
    { key: "github", label: "GitHub", hosts: ["github.com"] },
    { key: "mcmod", label: "MC 百科", hosts: ["www.mcmod.cn", "mcmod.cn"] },
  ],
};
