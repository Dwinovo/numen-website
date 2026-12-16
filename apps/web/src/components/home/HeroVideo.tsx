"use client";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { staticUrl } from "@/components/site/links";

/**
 * 首屏的游戏内演示视频。文件在静态资源桶里（static.numenai.cn），文件名带内容哈希、永久缓存；
 * 换视频就用 upload-static 传新文件，把下面的 key 换成它打印的那个。
 * 首尾做过交叉淡化，循环播放没有跳变。只在看得见时播放；系统要求减少动效时不自动播放；
 * 右下角的按钮可以随时暂停（自动播放超过 5 秒的动画要能停下来）。
 */
const MEDIA = {
  poster: staticUrl("media/home-loop-poster.8591ee3535.webp"),
  av1: staticUrl("media/home-loop-av1.ded0b837b5.mp4"),
  h264: staticUrl("media/home-loop.e5098d1b34.mp4"),
} as const;

export function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  // null：还没读到系统设置；之后表示用户（或减少动效设置）是否要求停下
  const [paused, setPaused] = useState<boolean | null>(null);

  useEffect(() => {
    setPaused(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!video || paused === null) return;
    if (paused) {
      video.pause();
      return;
    }
    // 自动播放要求静音；React 不一定把 muted 写成属性，这里直接设
    video.muted = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) video.play().catch(() => setPaused(true));
        else video.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [paused]);

  return (
    <div className="hero-video">
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        poster={MEDIA.poster}
        width={1600}
        height={900}
        aria-label="游戏内演示：玩家在「基地群」里给 Claude、DeepSeek、GPT 等同伴分派活儿，他们各自去盖房、喂牲畜、砍树、种地"
      >
        <source src={MEDIA.av1} type='video/mp4; codecs="av01.0.08M.08"' />
        <source src={MEDIA.h264} type='video/mp4; codecs="avc1.640029"' />
      </video>
      <button
        type="button"
        className="hero-video-toggle"
        data-paused={paused ? "" : undefined}
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "播放演示视频" : "暂停演示视频"}
      >
        {paused ? <Play size={16} fill="currentColor" /> : <Pause size={16} fill="currentColor" />}
      </button>
    </div>
  );
}
