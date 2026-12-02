/**
 * 首页大字和品牌方块用的弹簧参数，集中在一处调。
 * visualDuration 是「看起来到位」的时间，bounce 越大回弹越明显（0 不回弹）；都是 Motion 的弹簧，不是贝塞尔曲线。
 */
export const SPRING = {
  /** 字从上方落下：明显回弹一下再站稳 */
  drop: { type: "spring", visualDuration: 0.55, bounce: 0.42 },
  /** 大字后面的巨大方块从字后面被挤出来：先扁后弹开 */
  squeeze: { type: "spring", visualDuration: 0.7, bounce: 0.38 },
  /** 悬停抬起、放下：轻快不拖泥带水 */
  hover: { type: "spring", visualDuration: 0.22, bounce: 0.35 },
  /** 眼睛转向：很快，几乎不晃 */
  eye: { type: "spring", visualDuration: 0.16, bounce: 0.15 },
  /**
   * 打滚：整段翻滚是一个弹簧，先加速后减速，到位时轻轻回摆。
   * restDelta/restSpeed（度、度每秒）放宽一点：肉眼看已经停了就算到位，马上接下一个动作，不在弹簧的尾巴上干等
   */
  roll: { type: "spring", visualDuration: 1.1, bounce: 0.18, restDelta: 0.6, restSpeed: 8 },
  /** 滚完晕乎乎：欠阻尼，来回晃几下慢慢停 */
  dizzy: { type: "spring", stiffness: 260, damping: 7, restDelta: 0.3, restSpeed: 6 },
  /** 回到不摆的正中 */
  settle: { type: "spring", visualDuration: 0.3, bounce: 0 },
} as const;
