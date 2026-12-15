"use client";
import { Check, Link2, Pencil } from "lucide-react";
import Link from "next/link";
import { useClipboard } from "@/components/site/useClipboard";
import { useViewer } from "@/lib/viewer";

/**
 * 主页右上的按钮：复制这一页的链接；是自己的主页时多一个「编辑资料」。
 * 主页对所有人一样、能被 CDN 缓存，所以「是不是自己」在浏览器里判断。
 */
export function ProfileActions({ username, className }: { username: string; className?: string | undefined }) {
  const viewer = useViewer();
  const { status, copy } = useClipboard();
  return (
    <div className={className}>
      {viewer?.username === username && (
        <Link className="btn btn-sm" href="/settings">
          <Pencil size={16} aria-hidden="true" />
          编辑资料
        </Link>
      )}
      <button type="button" className="btn btn-sm" onClick={() => void copy(window.location.href)}>
        {status === "copied" ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
        {status === "copied" ? "已复制" : status === "failed" ? "复制失败" : "复制链接"}
      </button>
    </div>
  );
}
