/**
 * 默认头像：按用户名算出一个颜色和一张 5×5、左右对称的方块图（GitHub identicon 的做法，换成方块风格）。
 * 同一个用户名在哪儿、什么时候算都一样，服务端和浏览器画出来的也一样。
 */
export interface Identicon {
  /** 色相 0–359：底色和方块都用它，底色浅、方块深 */
  hue: number;
  /** 涂色的格子 [列, 行]，0–4，已经左右镜像好 */
  cells: readonly (readonly [number, number])[];
}

/** 图案 5 列，左边 3 列决定，右边 2 列照着镜像 */
const SIZE = 5;
const HALF = Math.ceil(SIZE / 2);

/** FNV-1a 32 位：短字符串上分布够匀，几行就能写完 */
function hash(text: string): number {
  let h = 2166136261;
  for (const ch of text) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function identicon(seed: string): Identicon {
  const h = hash(seed.toLowerCase());
  const cells: [number, number][] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < HALF; x++) {
      if (!((h >>> (y * HALF + x)) & 1)) continue;
      cells.push([x, y]);
      if (x !== SIZE - 1 - x) cells.push([SIZE - 1 - x, y]);
    }
  }
  return { hue: h % 360, cells };
}
