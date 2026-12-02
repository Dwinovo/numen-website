"use client";
import { type AnimationPlaybackControls, animate, motionValue } from "motion";
import { type RefObject, useEffect, useId, useRef } from "react";
import { MarkArt, MarkEye } from "@/components/site/Brand";
import { SPRING } from "./motion";

/** 眼睛最多往一边转多远，单位是 16×16 像素格 */
const LOOK_X = 0.55;
const LOOK_Y = 0.45;
/** 原地摇摆：左右各几度、摆一边多久 */
const SWAY_DEG = 8;
const SWAY_S = 1.2;
/**
 * 打滚的几何：方块是 100×100 画布里 78 宽、圆角 16.5 的圆角方，绕着着地的那个圆角翻。
 * 翻四分之一圈滚过「一条直边 + 四分之一圆角弧」= 45 + π×16.5/2 ≈ 71（画布宽度的 71%）；
 * 翻到 φ 度时中心比平放时高 (39−16.5)×√2×cos(45°−φ) + 16.5 − 39。按这个走，不会打滑也不会陷进字里
 */
const ROLL_STEP = 0.71;
const CORNER = (39 - 16.5) * Math.SQRT2;
const liftAt = (deg: number) => {
  const phi = ((Math.abs(deg) % 90) * Math.PI) / 180;
  return CORNER * Math.cos(Math.PI / 4 - phi) + 16.5 - 39;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);

const strokeProps = {
  fill: "none",
  stroke: "#141218",
  strokeWidth: 0.95,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** 开心时的眼睛：^ ^ */
function HappyEye() {
  return <path d="M-1.5 0.7 L0 -0.8 L1.5 0.7" {...strokeProps} />;
}

/** 打滚时紧紧闭着的眼睛：左眼 >、右眼 < */
function SquintEye({ left }: { left: boolean }) {
  return <path d={left ? "M-1.1 -1.2 L1 0 L-1.1 1.2" : "M1.1 -1.2 L-1 0 L1.1 1.2"} {...strokeProps} />;
}

/**
 * 「言出法随」下面的品牌方块（画成正的，不像 Logo 那样斜着），待在大字和标题之间那条空隙里。字落定后从上面掉下来，
 * 一直在原地左右摇摆，按自己的节奏东张西望、眨眼、打滚换地方（滚时闭眼 > <，滚完晕乎乎地晃几下）。不跟着鼠标。
 * 点它开心地蹦一下，点大字时被吓一跳。所有动作都是弹簧（Motion），互相打断时从当前的位置和速度接着走。
 * 页面在后台或者滚出屏幕时停下。纯装饰，大小和位置都按大字字号算。
 */
export function HeroBuddy({ wordRef }: { wordRef: RefObject<HTMLDivElement | null> }) {
  const id = useId().replace(/:/g, "");
  const ref = useRef<HTMLSpanElement>(null);
  const bodyRef = useRef<HTMLSpanElement>(null);
  const rollRef = useRef<HTMLSpanElement>(null);
  const swayRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const word = wordRef.current;
    const buddy = ref.current;
    const body = bodyRef.current;
    const roller = rollRef.current;
    const swayEl = swayRef.current;
    if (!word || !buddy || !body || !roller || !swayEl) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lids = [...buddy.querySelectorAll<SVGGElement>(".lid")];

    let alive = true;
    let visible = true;
    let rolling = false;
    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };

    // 动画用的几个量：眼睛朝向、原地摇摆、打滚角度。值一变就写回样式
    const eyeX = motionValue(0);
    const eyeY = motionValue(0);
    const swayR = motionValue(0);
    const swayY = motionValue(0);
    const angle = motionValue(0);
    let rollDir = 1;
    let rollSize = 0;
    const offs = [
      eyeX.on("change", (v) => buddy.style.setProperty("--lx", v.toFixed(3))),
      eyeY.on("change", (v) => buddy.style.setProperty("--ly", v.toFixed(3))),
      ...[swayR, swayY].map((mv) =>
        mv.on("change", () => {
          swayEl.style.transform = `translateY(${swayY.get()}%) rotate(${swayR.get()}deg)`;
        }),
      ),
      angle.on("change", (a) => {
        const x = rollDir * ROLL_STEP * (Math.abs(a) / 90) * rollSize;
        roller.style.transform = `translate(${x}px, ${-liftAt(a)}%) rotate(${a}deg)`;
      }),
    ];

    const gaze = (x: number, y: number) => {
      animate(eyeX, x * LOOK_X, SPRING.eye);
      animate(eyeY, y * LOOK_Y, SPRING.eye);
    };
    const blink = (times = 1) => {
      if (rolling || buddy.classList.contains("happy")) return;
      const scaleY = times === 2 ? [1, 0.1, 1, 0.1, 1] : [1, 0.1, 1];
      for (const lid of lids) animate(lid, { scaleY }, { duration: 0.17 * times, ease: "easeInOut" });
    };

    // 原地摇摆：先从当前位置缓到最左，再左右来回；停下时用弹簧回到正中，不会一下跳过去
    let swayCtl: AnimationPlaybackControls[] = [];
    let swayToken = 0;
    const stopSway = () => {
      swayToken++;
      for (const c of swayCtl) c.stop();
      swayCtl = [animate(swayR, 0, SPRING.settle), animate(swayY, 0, SPRING.settle)];
    };
    const startSway = async () => {
      const token = ++swayToken;
      for (const c of swayCtl) c.stop();
      swayCtl = [
        animate(swayR, -SWAY_DEG, { duration: SWAY_S / 2, ease: "easeInOut" }),
        animate(swayY, 0, { duration: SWAY_S / 2, ease: "easeInOut" }),
      ];
      await swayCtl[0]?.finished;
      if (token !== swayToken || !alive) return;
      swayCtl = [
        animate(swayR, [-SWAY_DEG, SWAY_DEG], {
          duration: SWAY_S,
          ease: "easeInOut",
          repeat: Number.POSITIVE_INFINITY,
          repeatType: "mirror",
        }),
        // 摆到正中时往上弹一下：一个来回弹两次
        animate(swayY, [0, -5, 0], { duration: SWAY_S, ease: "easeInOut", repeat: Number.POSITIVE_INFINITY }),
      ];
    };

    /** 等一会儿；页面在后台或者滚出屏幕时一直等到回来 */
    const sleep = async (ms: number) => {
      const until = performance.now() + ms;
      while (alive && (performance.now() < until || !visible || document.hidden)) {
        await new Promise((r) => window.setTimeout(r, Math.min(120, Math.max(16, until - performance.now()))));
      }
    };

    // 身体上的动作（落地压扁、开心蹦、吓一跳）都是一整段：起点是当前的样子（null），终点一定是原样，
    // 动作之间互相打断时从当前样子接着做，不会停在半路被压扁、压窄的样子
    /** 落地：先往下压扁，再弹回原形 */
    const squash = (amount = 1) => {
      animate(
        body,
        { scaleX: [null, 1 + 0.16 * amount, 1], scaleY: [null, 1 - 0.2 * amount, 1] },
        { duration: 0.45, times: [0, 0.2, 1], ease: ["easeOut", "backOut"] },
      );
    };

    /** 点它：往上蹦，开心地眯眼，落地压一下 */
    const hop = () => {
      buddy.classList.add("happy");
      later(900, () => buddy.classList.remove("happy"));
      animate(
        body,
        {
          y: [null, "-60%", "0%", "0%"],
          rotate: [null, -10, 0, 0],
          scaleX: [null, 0.94, 1.14, 1],
          scaleY: [null, 1.08, 0.84, 1],
        },
        { duration: 0.8, times: [0, 0.35, 0.62, 1], ease: ["easeOut", "easeIn", "backOut"] },
      );
    };
    /** 点大字：吓一跳 */
    const startle = () => {
      animate(
        body,
        { y: [null, "-24%", "0%", "0%"], scaleX: [null, 0.96, 1.08, 1], scaleY: [null, 1.06, 0.92, 1] },
        { duration: 0.5, times: [0, 0.35, 0.65, 1], ease: ["easeOut", "easeIn", "backOut"] },
      );
    };

    /** 东张西望几下 */
    const lookAround = async () => {
      for (let i = Math.round(rand(2, 4)); i > 0 && alive; i--) {
        gaze(rand(-1, 1), rand(-0.7, 0.8));
        await sleep(rand(500, 1400));
      }
      gaze(0, 0);
    };

    /**
     * 打滚换地方：整段是一个弹簧，转一整圈（地方够偶尔两圈），翻完正好正面朝上。
     * 往哪边滚看哪边有地方：范围是整排字的宽度（大字下面那条空隙）
     */
    const roll = async () => {
      const size = buddy.offsetWidth;
      const x0 = buddy.offsetLeft;
      const room = { left: x0, right: word.clientWidth - size - x0 };
      const perTurn = ROLL_STEP * size * 4;
      const dirs = ([-1, 1] as const).filter((d) => (d < 0 ? room.left : room.right) >= perTurn);
      const dir = dirs[Math.floor(Math.random() * dirs.length)];
      if (!dir) return;
      const turns = (dir < 0 ? room.left : room.right) >= perTurn * 2 && Math.random() < 0.35 ? 2 : 1;

      rolling = true;
      rollDir = dir;
      rollSize = size;
      buddy.classList.add("rolling");
      stopSway();
      angle.jump(0);
      await animate(angle, dir * 360 * turns, {
        ...SPRING.roll,
        visualDuration: SPRING.roll.visualDuration * (turns === 2 ? 1.6 : 1),
      }).finished;
      if (!alive) return;
      // 到位：位置交给 left，翻滚复位（转的是整圈，看起来一样），同一帧里换，不会闪
      buddy.style.left = `${x0 + dir * perTurn * turns}px`;
      angle.jump(0);
      roller.style.transform = "";
      rolling = false;
      buddy.classList.remove("rolling");
      squash(0.8);
      // 晕乎乎：欠阻尼的弹簧，自己来回晃几下慢慢停；眼睛乱瞟
      for (const c of swayCtl) c.stop();
      const dizzy = animate(swayR, 0, { ...SPRING.dizzy, velocity: dir * -220 });
      for (const gx of [-1, 1, -0.7, 0.6, 0]) {
        gaze(gx, rand(-0.3, 0.3));
        await sleep(140);
      }
      await dizzy.finished;
      if (alive && visible) void startSway();
    };

    // 点它：开心地蹦一下；点大字：吓一跳。整块是装饰（对读屏隐藏），所以直接挂点击监听
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      if (buddy.contains(e.target)) hop();
      else if (e.target.closest(".hero-letter")) startle();
    };
    word.addEventListener("click", onClick);

    // 滚出屏幕时不摆，回来接着摆
    const io = new IntersectionObserver(([entry]) => {
      const now = entry?.isIntersecting ?? true;
      if (now === visible) return;
      visible = now;
      if (!visible) stopSway();
      else if (!rolling) void startSway();
    });
    io.observe(buddy);

    // 落座：字开始落下后，等最后一个字落定，从上方掉下来，压扁再弹起
    let started = false;
    const onLanding = (e: Event) => {
      if (started) return;
      started = true;
      const lastLetterAt = (e as CustomEvent<{ at: number }>).detail?.at ?? 0.3;
      void (async () => {
        await animate(
          buddy,
          { y: ["-160%", "0%"], opacity: [0, 1] },
          { delay: lastLetterAt + 0.5, duration: 0.36, ease: "easeIn" },
        ).finished;
        if (!alive) return;
        squash();
        void startSway();
        void live();
        void blinking();
      })();
    };
    // HeroStage 开始放字时发这个事件；子组件的副作用先跑，所以这里一定先挂上
    buddy.style.opacity = "0";
    word.addEventListener("hero:landing", onLanding);

    // 它自己的日常
    const live = async () => {
      await sleep(rand(800, 1600));
      while (alive) {
        const r = Math.random();
        if (r < 0.45) await lookAround();
        else if (r < 0.8) await roll();
        else {
          gaze(0, 0);
          blink(2);
          await sleep(rand(900, 1600));
        }
        await sleep(rand(500, 1200));
      }
    };
    // 眨眼：间隔随机，像真的一样，偶尔连眨两下
    const blinking = async () => {
      while (alive) {
        await sleep(rand(2400, 5600));
        blink(Math.random() < 0.2 ? 2 : 1);
      }
    };

    return () => {
      alive = false;
      word.removeEventListener("click", onClick);
      word.removeEventListener("hero:landing", onLanding);
      io.disconnect();
      for (const t of timers) window.clearTimeout(t);
      for (const c of swayCtl) c.stop();
      for (const off of offs) off();
    };
  }, [wordRef]);

  return (
    <span className="hero-buddy" ref={ref}>
      <span className="hero-buddy-body" ref={bodyRef}>
        <span className="hero-buddy-roll" ref={rollRef}>
          <span className="hero-buddy-sway" ref={swayRef}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <MarkArt
                idPrefix={`buddy-${id}`}
                tilt={0}
                eye={(i) => (
                  <g className="look">
                    <g className="lid">
                      <MarkEye />
                    </g>
                    <g className="happy-eye">
                      <HappyEye />
                    </g>
                    <g className="squint-eye">
                      <SquintEye left={i === 0} />
                    </g>
                  </g>
                )}
              />
            </svg>
          </span>
        </span>
      </span>
    </span>
  );
}
