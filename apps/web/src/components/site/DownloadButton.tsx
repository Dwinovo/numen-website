"use client";
import { Download } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { HOVER_SPRING } from "./springs";

/** 高度，也是收起时圆的直径 */
const SIZE = 48;
/** 按下时缩一点，松手弹回 */
const PRESS = { scale: 0.94 } as const;

/**
 * 下载按钮（照 21st.dev 的 download-hover-button）：平时是一个带向下箭头的圆，鼠标移上去或键盘选中时
 * 横向展开成「下载 0.1.6」（宽度跟着文字走），箭头缩小淡出、文字从右边滑进来。
 * 没有悬停的设备（手机、平板）一直是展开的，不然看不出是什么。
 * 宽度、图标缩放、文字滑入都走全站悬停的弹簧，展开时稍微冲过头再弹回来。
 * 动画用 Motion 的弹簧（framer-motion 的后续版本），减少动态效果的设置由全站的 MotionConfig 管。
 */
export function DownloadButton({ href, label }: { href: string; label: string }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [noHover, setNoHover] = useState(false);
  useEffect(() => {
    const mq = matchMedia("(hover: none)");
    const sync = () => setNoHover(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const open = hovered || focused || noHover;

  return (
    <motion.a
      href={href}
      download
      className="download-button"
      initial={false}
      style={{ height: SIZE, minWidth: SIZE }}
      animate={{ width: open ? "auto" : SIZE }}
      whileTap={PRESS}
      transition={HOVER_SPRING}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <motion.span
        className="download-button-icon"
        initial={false}
        animate={{ opacity: open ? 0 : 1, scale: open ? 0.5 : 1, rotate: open ? -90 : 0 }}
        transition={HOVER_SPRING}
      >
        <Download size={22} aria-hidden="true" />
      </motion.span>
      <motion.span
        className="download-button-label"
        initial={false}
        animate={{ opacity: open ? 1 : 0, x: open ? 0 : 16 }}
        transition={{ ...HOVER_SPRING, opacity: { duration: 0.15, delay: open ? 0.05 : 0 } }}
      >
        <Download size={18} aria-hidden="true" />
        {label}
      </motion.span>
    </motion.a>
  );
}
