/**
 * 游戏内界面演示用到的像素素材：同伴的皮肤、物品栏图标、背景里的主世界。
 * 全部用代码画到 canvas 上再转成 data URL，不依赖图片文件。只能在浏览器里调用。
 */

export type Cell = string | null;
export type Grid = Cell[][];

const fill = <T>(rows: number, cols: number, value: T): T[][] =>
  Array.from({ length: rows }, () => Array<T>(cols).fill(value));

const put = <T>(g: T[][], r: number, c: number, v: T) => {
  const row = g[r];
  if (row) row[c] = v;
};

const hex2rgb = (hex: string): [number, number, number] => {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** a < 0 变暗，a > 0 变亮，按比例 */
const shade = (hex: string, a: number) => {
  const f = (v: number) => Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a);
  const [r, g, b] = hex2rgb(hex);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
};

const mix = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = hex2rgb(a);
  const [r2, g2, b2] = hex2rgb(b);
  const m = (x: number, y: number) => Math.round(x + (y - x) * t);
  return `rgb(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)})`;
};

/** 一格一像素画出来，交给 CSS 的 image-rendering: pixelated 放大 */
export function gridURL(g: readonly (readonly Cell[])[]): string {
  const c = document.createElement("canvas");
  c.width = g[0]?.length ?? 0;
  c.height = g.length;
  const x = c.getContext("2d");
  if (!x) return "";
  g.forEach((row, y) => {
    row.forEach((v, i) => {
      if (!v) return;
      x.fillStyle = v;
      x.fillRect(i, y, 1, 1);
    });
  });
  return c.toDataURL();
}

/* ---------- 同伴 ---------- */

type HairStyle = "long" | "short" | "bob" | "bangs" | "hood";

export interface Face {
  skin: string;
  hair: string;
  eye: string;
  style: HairStyle;
  /** 只有 hood 发型用 */
  hood?: string;
  shirt: string;
  pants: string;
  shoes: string;
  blush?: boolean;
}

export type Status = "idle" | "work" | "new" | "wait" | "off";
export type PersonaId = "ember" | "moss" | "juno" | "kiri" | "pip";

export interface Persona {
  name: string;
  st: Status;
  f: Face;
}

export const PERSONAS: Record<PersonaId, Persona> = {
  ember: {
    name: "Ember",
    st: "idle",
    f: {
      skin: "#f2c6a0",
      hair: "#c8442f",
      eye: "#3f7a46",
      style: "long",
      shirt: "#33415c",
      pants: "#2e2e38",
      shoes: "#1e1e22",
      blush: true,
    },
  },
  moss: {
    name: "Moss",
    st: "work",
    f: {
      skin: "#e0b08a",
      hair: "#5a3b24",
      eye: "#2f5d9a",
      style: "hood",
      hood: "#4e7d3a",
      shirt: "#4e7d3a",
      pants: "#5b4a35",
      shoes: "#2a2018",
    },
  },
  juno: {
    name: "Juno",
    st: "new",
    f: {
      skin: "#8d5b3d",
      hair: "#1c1818",
      eye: "#4a2f1d",
      style: "short",
      shirt: "#c99a2e",
      pants: "#3a3030",
      shoes: "#1a1414",
    },
  },
  kiri: {
    name: "Kiri",
    st: "wait",
    f: {
      skin: "#f6dcc8",
      hair: "#e8ecf2",
      eye: "#3c8ad8",
      style: "bob",
      shirt: "#8db4dc",
      pants: "#4a5470",
      shoes: "#22252e",
      blush: true,
    },
  },
  pip: {
    name: "Pip",
    st: "off",
    f: {
      skin: "#f4d0aa",
      hair: "#e8c55c",
      eye: "#4f7d30",
      style: "bangs",
      shirt: "#c25b7a",
      pants: "#3b3f60",
      shoes: "#222222",
      blush: true,
    },
  },
};

/** 8×8 的脸：头发、眼睛、鼻子嘴巴的阴影，按发型补两侧 */
export function facePix(f: Face): string[][] {
  const S = f.skin;
  const H = f.hair;
  const p = fill(8, 8, S);
  for (let c = 0; c < 8; c++) {
    put(p, 0, c, H);
    put(p, 1, c, H);
  }
  if (f.style === "long") {
    for (let r = 2; r < 8; r++) {
      put(p, r, 0, H);
      put(p, r, 7, H);
    }
    put(p, 2, 1, H);
    put(p, 2, 6, H);
    put(p, 2, 2, H);
  }
  if (f.style === "short") {
    put(p, 2, 0, H);
    put(p, 2, 7, H);
    put(p, 2, 1, H);
    put(p, 3, 0, H);
  }
  if (f.style === "bob") {
    for (let r = 2; r < 6; r++) {
      put(p, r, 0, H);
      put(p, r, 7, H);
    }
    for (const c of [1, 2, 5, 6]) put(p, 2, c, H);
  }
  if (f.style === "bangs") {
    for (const c of [0, 1, 2, 3, 5, 6, 7]) put(p, 2, c, H);
    put(p, 3, 0, H);
    put(p, 3, 7, H);
  }
  if (f.style === "hood") {
    const D = f.hood ?? H;
    for (let c = 0; c < 8; c++) put(p, 0, c, D);
    put(p, 1, 0, D);
    put(p, 1, 7, D);
    for (let r = 2; r < 8; r++) {
      put(p, r, 0, D);
      put(p, r, 7, D);
    }
    put(p, 2, 1, H);
    put(p, 2, 6, H);
  }
  put(p, 4, 1, "#f4f4f4");
  put(p, 4, 2, f.eye);
  put(p, 4, 5, f.eye);
  put(p, 4, 6, "#f4f4f4");
  put(p, 5, 3, shade(S, -0.08));
  put(p, 5, 4, shade(S, -0.08));
  put(p, 6, 3, shade(S, -0.28));
  put(p, 6, 4, shade(S, -0.28));
  if (f.blush) {
    put(p, 5, 1, mix(S, "#ff7f86", 0.35));
    put(p, 5, 6, mix(S, "#ff7f86", 0.35));
  }
  return p;
}

/** 16×32 的正面全身像，站在面板旁边 */
export function bodyPix(f: Face): Grid {
  const g: Grid = fill<Cell>(32, 16, null);
  const fp = facePix(f);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) put(g, y, x + 4, fp[y]?.[x] ?? null);
  const sh = f.shirt;
  const sk = f.skin;
  for (let y = 8; y < 20; y++) {
    for (let x = 4; x < 12; x++) put(g, y, x, sh);
    for (let x = 0; x < 4; x++) put(g, y, x, y < 13 ? shade(sh, -0.2) : y < 19 ? shade(sk, -0.14) : shade(sk, -0.28));
    for (let x = 12; x < 16; x++) put(g, y, x, y < 13 ? shade(sh, -0.06) : y < 19 ? sk : shade(sk, -0.16));
  }
  put(g, 8, 7, sk);
  put(g, 8, 8, sk);
  if (f.style === "long") {
    for (let y = 8; y < 11; y++) {
      put(g, y, 4, f.hair);
      put(g, y, 11, f.hair);
    }
  }
  for (let x = 4; x < 12; x++) put(g, 19, x, shade(f.pants, -0.3));
  for (let y = 20; y < 32; y++) {
    for (let x = 4; x < 12; x++) put(g, y, x, y >= 29 ? f.shoes : x < 8 ? shade(f.pants, -0.12) : f.pants);
  }
  return g;
}

export type Side = "f" | "b" | "r" | "l" | "t" | "u";
export const SIDES: readonly Side[] = ["f", "b", "r", "l", "t", "u"];
export type HeadTex = Record<Side, string>;

const texCache = new Map<PersonaId, HeadTex>();

/** 头像是一个真的 3D 方块，这里给六个面各出一张贴图 */
export function headTex(id: PersonaId): HeadTex {
  const cached = texCache.get(id);
  if (cached) return cached;
  const f = PERSONAS[id].f;
  const H = f.style === "hood" ? (f.hood ?? f.hair) : f.hair;
  const Sk = f.skin;
  // 长发、波波头和兜帽在侧面和背面盖得更低
  const deep = f.style === "long" || f.style === "bob" || f.style === "hood" ? 6 : 3;
  const g = (cell: (r: number, c: number) => string) =>
    Array.from({ length: 8 }, (_, r) => Array.from({ length: 8 }, (_, c) => cell(r, c)));
  const tex: HeadTex = {
    f: gridURL(facePix(f)),
    r: gridURL(g((r, c) => (r < 3 || (r < deep && c >= 4) ? H : Sk))),
    l: gridURL(g((r, c) => (r < 3 || (r < deep && c < 4) ? H : Sk))),
    b: gridURL(g((r) => (r < Math.max(deep, 6) ? H : shade(Sk, -0.06)))),
    t: gridURL(g(() => H)),
    u: gridURL(g(() => shade(Sk, -0.12))),
  };
  texCache.set(id, tex);
  return tex;
}

/* ---------- 物品栏图标 ---------- */

const PAL: Record<string, string> = {
  K: "#1b1b1b",
  S: "#a7adb3",
  W: "#e9eef2",
  B: "#7a5528",
  b: "#5a3c18",
  L: "#b8925a",
  l: "#8d6b3a",
  C: "#8a8a8a",
  c: "#6b6b6b",
  d: "#a0a0a0",
  Y: "#ffe066",
  y: "#ff9a1f",
  T: "#6b4a22",
  D: "#9a5b22",
  e: "#d79a4e",
  R: "#e3262a",
  H: "#ffffff",
  F: "#c47a3a",
  f: "#7a3f14",
  G: "#e8dcc4",
};

/** 每行一个字符串，字符查 PAL，「.」是透明 */
const spr = (rows: readonly string[]) =>
  gridURL(rows.map((r) => [...r].map((ch) => (ch === "." ? null : (PAL[ch] ?? null)))));

export type SpriteName = "sword" | "pick" | "axe" | "log" | "cobble" | "torch" | "bread" | "heart" | "food";
let spriteCache: Record<SpriteName, string> | null = null;

export function sprites(): Record<SpriteName, string> {
  spriteCache ??= {
    sword: spr(["......SW", ".....SWS", "....SWS.", "K..SWS..", ".KSWS...", "..BK....", ".B..K...", "B......."]),
    pick: spr([".SSSSS..", "S...BKS.", "...B..S.", "..B...S.", ".B......", "B.......", "........", "........"]),
    axe: spr(["..SSS...", ".SSSSB..", "..SSB...", "...B....", "..B.....", ".B......", "B.......", "........"]),
    log: spr(["bbbbbbbb", "bLLLLLLb", "bLllllLb", "bLlLLlLb", "bLlLLlLb", "bLllllLb", "bLLLLLLb", "bbbbbbbb"]),
    cobble: spr(["CcCdCCcC", "cCdCcdCc", "CdcCCcdC", "dCCcdCCd", "CcdCCdcC", "cCCdcCCc", "CdcCdCdC", "CcCcCcCc"]),
    torch: spr(["...yY...", "...YY...", "...TT...", "...TT...", "...TT...", "...TT...", "...TT...", "........"]),
    bread: spr(["........", "..eeee..", ".eDeDee.", "eDeeDeeD", "DeeDeeDe", ".DDDDDD.", "........", "........"]),
    heart: spr([
      ".KK...KK.",
      "KRRK.KRRK",
      "KRHRKRRRK",
      "KRRRRRRRK",
      ".KRRRRRK.",
      "..KRRRK..",
      "...KRK...",
      "....K....",
      ".........",
    ]),
    food: spr([
      "...fff...",
      "..fFFFf..",
      ".fFFFFFf.",
      ".fFFFFFf.",
      "..fFFFf..",
      ".GfffK...",
      "GG.......",
      "G........",
      ".........",
    ]),
  };
  return spriteCache;
}

/* ---------- 背景里的主世界 ---------- */

/** 固定种子的伪随机数，保证每次画出来的云和草地都一样 */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 按 1920×1080 的设计稿画天空、远山、草地和树，等比铺满画布并贴底对齐。
 * W、H 是 CSS 像素，内部按设备像素比放大（最多 2 倍）保证清晰。
 */
export function drawWorld(cv: HTMLCanvasElement, W: number, H: number) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
  const x = cv.getContext("2d");
  if (!x) return;
  const R = rng(11);
  const s = Math.max(W / 1920, H / 1080) * dpr;
  x.setTransform(s, 0, 0, s, (W * dpr - 1920 * s) / 2, H * dpr - 1080 * s);
  x.imageSmoothingEnabled = false;

  let g = x.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, "#5d8fe4");
  g.addColorStop(0.75, "#a3c6f6");
  g.addColorStop(1, "#cfe1fa");
  x.fillStyle = g;
  x.fillRect(-2000, -2000, 6000, 3000);

  // 太阳
  x.fillStyle = "rgba(255,250,220,.22)";
  x.fillRect(1370, 80, 150, 150);
  x.fillStyle = "#fffbe8";
  x.fillRect(1405, 115, 80, 80);

  // 方块云
  for (let c = 0; c < 8; c++) {
    const cx = R() * 2100 - 150;
    const cy = 60 + R() * 190;
    const w = 4 + Math.floor(R() * 6);
    x.fillStyle = `rgba(255,255,255,${0.75 + R() * 0.2})`;
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < 2; j++) if (R() > 0.22 || j === 0) x.fillRect(cx + i * 46, cy + j * 22, 46, 22);
    }
  }

  const ridge = (y0: number, amp: number, step: number, col: string, seed: number, top?: string) => {
    const r = rng(seed);
    let y = y0;
    for (let px = 0; px < 1920; px += step) {
      y += (r() - 0.5) * amp;
      y = Math.max(y0 - 150, Math.min(y0 + 25, y));
      x.fillStyle = col;
      x.fillRect(px, y, step, 700 - y);
      if (top) {
        x.fillStyle = top;
        x.fillRect(px, y, step, Math.max(4, step / 5));
      }
    }
  };
  ridge(470, 70, 34, "#a9c0da", 3);
  ridge(530, 55, 30, "#90b294", 5, "#a3c39c");
  ridge(585, 40, 40, "#6b9a4a", 9, "#7db257");

  // 近处的草地：越往下方块越大，做出透视
  let y = 600;
  let bh = 10;
  while (y < 1080) {
    const bw = bh * 1.5;
    for (let px = -R() * bw; px < 1920; px += bw) {
      x.fillStyle = `hsl(${92 + R() * 12},${40 + R() * 10}%,${33 + R() * 7}%)`;
      x.fillRect(px, y, bw + 1, bh + 1);
      for (let k = 0; k < 4; k++) {
        x.fillStyle = R() > 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.08)";
        x.fillRect(px + R() * bw, y + R() * bh, bh / 6, bh / 6);
      }
    }
    y += bh;
    bh *= 1.12;
  }

  // 地平线上的雾
  g = x.createLinearGradient(0, 560, 0, 720);
  g.addColorStop(0, "rgba(207,225,250,.75)");
  g.addColorStop(1, "rgba(207,225,250,0)");
  x.fillStyle = g;
  x.fillRect(0, 560, 1920, 160);

  const tree = (cx: number, base: number, u: number) => {
    x.fillStyle = "rgba(0,0,0,.18)";
    x.fillRect(cx - u * 2.5, base - u * 0.2, u * 5, u * 0.5);
    x.fillStyle = "#6b4a28";
    x.fillRect(cx - u / 2, base - u * 4, u, u * 4);
    x.fillStyle = "#5a3d20";
    x.fillRect(cx - u / 2, base - u * 4, u / 3, u * 4);
    for (const [a, b, w, h] of [
      [-2, -6, 5, 2],
      [-1.5, -7.2, 4, 1.3],
      [-1, -8, 2, 1],
    ] as const) {
      for (let i = 0; i < w; i++) {
        for (let j = 0; j < h; j++) {
          x.fillStyle = `hsl(${100 + R() * 14},45%,${24 + R() * 10}%)`;
          x.fillRect(cx + (a + i) * u, base + (b + j) * u, u + 1, u + 1);
        }
      }
    }
  };
  tree(300, 860, 46);
  tree(940, 688, 20);
  tree(1180, 676, 16);
  tree(120, 700, 22);
  tree(1700, 900, 40);
}
