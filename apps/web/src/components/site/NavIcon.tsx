import {
  BookOpen,
  Compass,
  Download,
  type LucideIcon,
  MessageCircle,
  Package,
  Plus,
  Puzzle,
  Smile,
  Sparkles,
} from "lucide-react";

/**
 * 导航用的图标，按名字查。资源类型用它的 key（skill、persona……）查；
 * 加了新类型还没配图标时用通用的「包裹」，导航照常能用。
 */
const ICONS: Record<string, LucideIcon> = {
  discover: Compass,
  docs: BookOpen,
  download: Download,
  community: MessageCircle,
  publish: Plus,
  skill: Sparkles,
  persona: Smile,
  plugin: Puzzle,
};

export function NavIcon({ name, size = 16 }: { name: string; size?: number }) {
  const Icon = ICONS[name] ?? Package;
  return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
}
