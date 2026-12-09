import Link from "next/link";
import type { ReactNode } from "react";

/** 一只眼睛：黑色圆角块加一点高光，(0, 0) 是眼睛中心，单位是 16×16 像素格 */
export function MarkEye() {
  return (
    <>
      <rect x="-1.62" y="-2.1" width="3.24" height="4.2" rx="1.36" fill="#141218" />
      <rect x="-0.648" y="-1.512" width="1.23" height="1.176" rx="0.6" fill="#FFF" opacity=".95" />
    </>
  );
}

/** 方块轮廓往里收的量（100×100 坐标里），见 MarkArt 里的裁剪框 */
const EDGE_INSET = 0.5;

/** 两只眼睛在 16×16 像素格里的位置 */
export const MARK_EYES = [
  [5.48, 10.12],
  [10.52, 10.12],
] as const;

/**
 * 品牌方块（长眼睛的草方块）的图形，画在 100×100 的坐标里。只有这一份画法（和 minecraft-numen 仓库
 * assets/branding/logo 里的定稿一致），两种用法：
 * - 完整的方块（默认，边长 78、居中）：会动的地方用，首页的小方块、大字后面的大 logo、快速开始里召唤出来的那只；
 * - 方形图标（MarkSquare，方块放大到 104、偏右下，被方框裁去一角，「半遮面」）：页头页脚、登录框这些静态的地方。
 * Logo 往左斜 11 度（tilt）；首页的小方块画成正的，由它自己的动作来摆。
 * 同一页画多份时 idPrefix 要不同，渐变和裁剪的 id 才不会撞。
 */
export function MarkArt({
  idPrefix,
  tilt = -11,
  size = 78,
  at = [50, 50],
  eye = () => <MarkEye />,
}: {
  idPrefix: string;
  tilt?: number;
  /** 方块边长 */
  size?: number;
  /** 方块中心的位置 */
  at?: readonly [number, number];
  eye?: (i: number) => ReactNode;
}) {
  const light = `${idPrefix}-light`;
  const clip = `${idPrefix}-clip`;
  const half = size / 2;
  // 方块是 16×16 像素格，圆角和边长同比例
  const px = size / 16;
  return (
    <g transform={`translate(${at[0]} ${at[1]}) rotate(${tilt}) translate(${-half} ${-half})`}>
      <defs>
        <radialGradient id={light} cx=".28" cy=".22" r=".95">
          <stop offset="0" stopColor="#FFF" stopOpacity=".36" />
          <stop offset=".55" stopColor="#FFF" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".24" />
        </radialGradient>
        {/* 像素格用 crispEdges 画（相邻格之间才没有缝），转了角度以后格子的直边没有抗锯齿。
            裁剪框往里缩半个单位，方块的外轮廓就由（有抗锯齿的）裁剪边决定，不会出锯齿 */}
        <clipPath id={clip}>
          <rect
            x={EDGE_INSET}
            y={EDGE_INSET}
            width={size - 2 * EDGE_INSET}
            height={size - 2 * EDGE_INSET}
            rx={size * (16.5 / 78) - EDGE_INSET}
          />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <g transform={`scale(${px})`}>
          <g shapeRendering="crispEdges">
            <rect width="16" height="16" fill="#94603A" />
            <rect x="3" y="9" width="2" height="2" fill="#a26d44" />
            <rect x="11" y="8" width="2" height="2" fill="#875532" />
            <rect x="6" y="12" width="2" height="2" fill="#a26d44" />
            <rect x="13" y="13" width="2" height="2" fill="#875532" />
            <rect x="1" y="14" width="2" height="2" fill="#a26d44" />
            <rect x="9" y="15" width="2" height="2" fill="#875532" />
            <rect x="4" y="6.5" width="2" height="2" fill="#a26d44" />
            <rect x="14" y="10" width="2" height="2" fill="#875532" />
            <path
              d="M0 0 H16 V5.5 H14 V4.5 H12 V6.5 H10 V4.5 H10 V5.5 H8 V4.5 H6 V5.5 H4 V4.5 H4 V6.5 H2 V4.5 H0 Z"
              fill="#5DBB48"
            />
            <rect x="2" y="1" width="2" height="1.5" fill="#6ec858" />
            <rect x="7" y="0.5" width="2" height="1.5" fill="#52ae3e" />
            <rect x="12" y="2" width="2" height="1.5" fill="#6ec858" />
            <rect x="5" y="3" width="2" height="1.5" fill="#52ae3e" />
            <rect x="14" y="1" width="2" height="1.5" fill="#6ec858" />
          </g>
        </g>
        <rect width={size} height={size} fill={`url(#${light})`} />
      </g>
      <g transform={`scale(${px})`}>
        {MARK_EYES.map(([x, y], i) => (
          <g transform={`translate(${x} ${y})`} key={x}>
            {eye(i)}
          </g>
        ))}
      </g>
    </g>
  );
}

/** 方形图标里方块的边长和中心：放大、偏右下，被 100×100 的方框裁去右下一角 */
const SQUARE_SIZE = 104;
const SQUARE_AT = [60, 64] as const;

/**
 * 品牌方块的 SVG 雪碧图，放在 <body> 开头一次：#mark 是完整的方块，#mark-square 是方形图标。
 * 方形图标的底色是 --mark-tile（浅色暖白、深色近黑，同品牌定稿），方块投一道带泥土棕的下落影，四角按 22% 裁圆。
 */
export function MarkSprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="mark" viewBox="0 0 100 100">
        <MarkArt idPrefix="mark" />
      </symbol>
      <symbol id="mark-square" viewBox="0 0 100 100">
        <defs>
          <clipPath id="mark-square-tile">
            <rect width="100" height="100" rx="22" />
          </clipPath>
          <filter id="mark-square-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="3.6" />
            <feOffset dy="3" result="blur" />
            <feFlood floodColor="#4A2C14" floodOpacity=".34" />
            <feComposite in2="blur" operator="in" />
          </filter>
        </defs>
        <g clipPath="url(#mark-square-tile)">
          <rect width="100" height="100" style={{ fill: "var(--mark-tile)" }} />
          <g
            transform={`translate(${SQUARE_AT[0]} ${SQUARE_AT[1]}) rotate(-11) translate(${-SQUARE_SIZE / 2} ${-SQUARE_SIZE / 2})`}
          >
            <rect
              width={SQUARE_SIZE}
              height={SQUARE_SIZE}
              rx={SQUARE_SIZE * (16.5 / 78)}
              filter="url(#mark-square-shadow)"
            />
          </g>
          <MarkArt idPrefix="mark-square" size={SQUARE_SIZE} at={SQUARE_AT} />
        </g>
      </symbol>
    </svg>
  );
}

/** 静态的完整方块（不裁、斜着放，如下载页文件框里的背景光），尺寸由 className 定 */
export function Mark({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <use href="#mark" />
    </svg>
  );
}

/** 静态的品牌图标（方形、半遮面），尺寸由 className 定 */
export function MarkSquare({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <use href="#mark-square" />
    </svg>
  );
}

/** 页头页脚左上角的「方块 + 言出法随」（中文站只用中文名） */
export function Brand({ label }: { label?: string }) {
  return (
    <Link className="brand" href="/" aria-label={label}>
      <MarkSquare />
      <b>言出法随</b>
    </Link>
  );
}
