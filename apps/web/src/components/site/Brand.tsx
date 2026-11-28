import Link from "next/link";

/**
 * 品牌方块的 SVG 雪碧图，放在 <body> 开头一次，页面里用 <use href="#mark"> 引用。
 * 泥土和草皮的颜色读 CSS 变量（--d1..--d3、--g1..--g3），首页环绕的小方块靠它换成别的方块。
 */
export function MarkSprite() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <symbol id="mark" viewBox="0 0 100 100">
        <g transform="translate(50 50) rotate(-11) translate(-39 -39)">
          <defs>
            <radialGradient id="Lm" cx=".28" cy=".22" r=".95">
              <stop offset="0" stopColor="#FFF" stopOpacity=".36" />
              <stop offset=".55" stopColor="#FFF" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity=".24" />
            </radialGradient>
            <clipPath id="cm">
              <rect width="78" height="78" rx="16.5" />
            </clipPath>
          </defs>
          <g clipPath="url(#cm)">
            <g transform="scale(4.875)">
              <g shapeRendering="crispEdges">
                <rect width="16" height="16" fill="var(--d1,#94603A)" />
                <rect x="3" y="9" width="2" height="2" fill="var(--d2,#a26d44)" />
                <rect x="11" y="8" width="2" height="2" fill="var(--d3,#875532)" />
                <rect x="6" y="12" width="2" height="2" fill="var(--d2,#a26d44)" />
                <rect x="13" y="13" width="2" height="2" fill="var(--d3,#875532)" />
                <rect x="1" y="14" width="2" height="2" fill="var(--d2,#a26d44)" />
                <rect x="9" y="15" width="2" height="2" fill="var(--d3,#875532)" />
                <rect x="4" y="6.5" width="2" height="2" fill="var(--d2,#a26d44)" />
                <rect x="14" y="10" width="2" height="2" fill="var(--d3,#875532)" />
                <path
                  d="M0 0 H16 V5.5 H14 V4.5 H12 V6.5 H10 V4.5 H10 V5.5 H8 V4.5 H6 V5.5 H4 V4.5 H4 V6.5 H2 V4.5 H0 Z"
                  fill="var(--g1,#5DBB48)"
                />
                <rect x="2" y="1" width="2" height="1.5" fill="var(--g2,#6ec858)" />
                <rect x="7" y="0.5" width="2" height="1.5" fill="var(--g3,#52ae3e)" />
                <rect x="12" y="2" width="2" height="1.5" fill="var(--g2,#6ec858)" />
                <rect x="5" y="3" width="2" height="1.5" fill="var(--g3,#52ae3e)" />
                <rect x="14" y="1" width="2" height="1.5" fill="var(--g2,#6ec858)" />
              </g>
            </g>
            <rect width="78" height="78" fill="url(#Lm)" />
          </g>
          <g transform="scale(4.875)">
            <g transform="translate(5.48 10.12)">
              <rect x="-1.62" y="-2.1" width="3.24" height="4.2" rx="1.36" fill="#141218" />
              <rect x="-0.648" y="-1.512" width="1.23" height="1.176" rx="0.6" fill="#FFF" opacity=".95" />
            </g>
            <g transform="translate(10.52 10.12)">
              <rect x="-1.62" y="-2.1" width="3.24" height="4.2" rx="1.36" fill="#141218" />
              <rect x="-0.648" y="-1.512" width="1.23" height="1.176" rx="0.6" fill="#FFF" opacity=".95" />
            </g>
          </g>
        </g>
      </symbol>
    </svg>
  );
}

/** 页头页脚左上角的「方块 + Numen + 言出法随」 */
export function Brand({ label }: { label?: string }) {
  return (
    <Link className="brand" href="/" aria-label={label}>
      <svg aria-hidden="true">
        <use href="#mark" />
      </svg>
      <b>Numen</b>
      <small>言出法随</small>
    </Link>
  );
}
