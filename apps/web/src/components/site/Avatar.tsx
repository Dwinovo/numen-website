import type { CSSProperties } from "react";
import { identicon } from "@/lib/identicon";

/**
 * 用户头像。现在都是按用户名生成的方块图（lib/identicon），以后能上传图片时也从这里换。
 * 页头这种小的用圆形，其余用圆角方块（圆角跟着尺寸走）。颜色和深浅模式见 site.css 的 .avatar。
 */
export function Avatar({
  username,
  size,
  round,
  className,
}: {
  username: string;
  size: number;
  round?: boolean;
  className?: string | undefined;
}) {
  const { hue, cells } = identicon(username);
  return (
    <svg
      className={className ? `avatar ${className}` : "avatar"}
      data-round={round || undefined}
      style={{ "--hue": hue } as CSSProperties}
      width={size}
      height={size}
      viewBox="0 0 12 12"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect className="avatar-bg" width="12" height="12" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} className="avatar-cell" x={1 + x * 2} y={1 + y * 2} width="2" height="2" />
      ))}
    </svg>
  );
}
