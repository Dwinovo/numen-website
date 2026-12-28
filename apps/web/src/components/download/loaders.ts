/**
 * 加载器的名字和 logo（public/images/loaders），以及下载页上的先后。有哪些加载器由发版记录决定，
 * 这里只管认识的那几个怎么显示；不认识的（以后新加的）用它的名字、排在后面，没有 logo。
 * logo 都取自各自官方的仓库：NeoForge 是 neoforged/NeoForge 的 .idea/icon.svg，Fabric 是 FabricMC/fabric-docs 的
 * public/favicon.png，Forge 是 MinecraftForge/MinecraftForge 的 docs/assets/Forge_logo.svg 里的铁砧（深色模式换成浅色，不然看不见）
 */
const KNOWN: Readonly<Record<string, { label: string; icon: string }>> = {
  neoforge: { label: "NeoForge", icon: "/images/loaders/neoforge.svg" },
  fabric: { label: "Fabric", icon: "/images/loaders/fabric.png" },
  forge: { label: "Forge", icon: "/images/loaders/forge.svg" },
};
const ORDER = Object.keys(KNOWN);

export const loaderInfo = (loader: string): { label: string; icon?: string } =>
  KNOWN[loader] ?? { label: loader.charAt(0).toUpperCase() + loader.slice(1) };

/** 认识的按 NeoForge、Fabric、Forge 排，不认识的按名字排在后面 */
export function compareLoaders(a: string, b: string): number {
  const rank = (l: string) => (ORDER.includes(l) ? ORDER.indexOf(l) : ORDER.length);
  return rank(a) - rank(b) || a.localeCompare(b);
}
