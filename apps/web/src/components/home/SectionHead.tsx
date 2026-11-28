import type { ReactNode } from "react";

export function SectionHead({
  eyebrow,
  title,
  center,
  children,
}: {
  eyebrow: string;
  title: string;
  center?: boolean;
  /** 标题下面的说明文字 */
  children?: ReactNode;
}) {
  return (
    <div className={center ? "section-head center" : "section-head"}>
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
  );
}

/** 首页每一节的外框：上边距 + 两侧留白 + 居中的内容列 */
export function Section({ children }: { children: ReactNode }) {
  return (
    <section className="section gutter">
      <div className="wrap">{children}</div>
    </section>
  );
}
