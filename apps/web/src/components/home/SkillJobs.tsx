"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { JOBS } from "./data";

const installCommand = (slug: string) => `/numen skill install ${slug}`;

/** 技能示例：左边选一项差事，右边看它什么时候加载、会做什么、一段示例对话和安装命令 */
export function SkillJobs() {
  const [index, setIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const codeRef = useRef<HTMLElement>(null);
  const job = JOBS[index] ?? JOBS[0];

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  if (!job) return null;

  const copy = async () => {
    const text = installCommand(job.slug);
    try {
      await navigator.clipboard.writeText(text);
      setToast(`已复制：${text}`);
    } catch {
      // 没有剪贴板权限（比如非 HTTPS）时退一步：选中命令让用户自己复制
      const code = codeRef.current;
      const sel = window.getSelection();
      if (code && sel) {
        const range = document.createRange();
        range.selectNodeContents(code);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      setToast("已选中，按 Ctrl+C 复制");
    }
  };

  return (
    <div className="jobs reveal">
      <div className="job-list" role="tablist" aria-label="技能示例">
        {JOBS.map((j, i) => (
          <button
            key={j.slug}
            type="button"
            role="tab"
            id={`job-tab-${i}`}
            aria-selected={i === index}
            aria-controls="job-panel"
            onClick={() => setIndex(i)}
          >
            <b>{j.title}</b>
            <span>{j.slug}</span>
          </button>
        ))}
      </div>
      <div id="job-panel" role="tabpanel" aria-labelledby={`job-tab-${index}`}>
        {/* 换 key 让卡片重新挂载，入场和对话逐条出现的动画会重播 */}
        <div className="job" key={job.slug}>
          <div className="job-meta">
            <div>
              <small>什么时候加载</small>
              {job.when}
            </div>
            <div>
              <small>会做什么</small>
              {job.does}
            </div>
          </div>
          <div className="job-chat">
            {job.chat.map(([who, text]) => (
              <div className={who} key={text}>
                {text}
              </div>
            ))}
          </div>
          <div className="install">
            <code ref={codeRef}>{installCommand(job.slug)}</code>
            <button type="button" onClick={copy}>
              复制
            </button>
          </div>
          {job.onSite ? (
            <Link className="btn btn-sm" style={{ justifySelf: "start" }} href={`/skills/${job.slug}`}>
              查看这个技能 →
            </Link>
          ) : (
            <Link className="btn btn-sm" style={{ justifySelf: "start" }} href="/skills">
              浏览技能库 →
            </Link>
          )}
        </div>
      </div>
      {toast ? (
        <div className="toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
