"use client";
import type { IconLink } from "./brands";
import { useClipboard } from "./useClipboard";

function IconLinkItem({ link, className }: { link: IconLink; className: string | undefined }) {
  const { mark, title, action } = link;
  const { status, copy } = useClipboard();
  const icon = (
    <>
      {mark}
      <span className="vh">{title}</span>
    </>
  );
  if (action.kind === "link") {
    return (
      <a className={className} href={action.href} target="_blank" rel="noopener" title={title}>
        {icon}
      </a>
    );
  }
  // 复制不了（没有剪贴板权限）就弹框把号码给出来，让用户自己抄
  const onCopy = async () => {
    if (!(await copy(action.value))) window.prompt(title, action.value);
  };
  return (
    <button type="button" className={className} title={title} onClick={onCopy}>
      {icon}
      {/* 复制成功的提示：图标下面冒一个小气泡 */}
      {status === "copied" && (
        <span className="icon-tip" role="status">
          已复制
        </span>
      )}
    </button>
  );
}

/**
 * 一排只有图标的链接（页头右上角、社区页作者的联系方式）。链接的点开，号码（微信号、邮箱）点了复制；
 * 长什么样由 className 定，title 是悬停提示和读屏文字
 */
export function IconLinks({ links, className }: { links: readonly IconLink[]; className: string | undefined }) {
  return links.map((link) => <IconLinkItem key={link.key} link={link} className={className} />);
}
