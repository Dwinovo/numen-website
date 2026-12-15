import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./blocks.module.css";

/**
 * 站内页面共用的几块：页标题、卡片、卡片里的一行、图标方块、状态、数字、表单的一行、空状态。
 * 个人中心、发布页都用它们，间距、圆角、进场动画在这里统一，各页只管放内容。样式在 blocks.module.css。
 */

/** 颜色的含义：accent 好的 / 通过，danger 不好的 / 被拒，warning 等着的，info 别人的消息，muted 无所谓好坏 */
export type Tone = "accent" | "danger" | "warning" | "info" | "muted";

/** 页标题（下面可以有一句说明），右边可以放这一页的操作按钮 */
export function PageHead({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className={`rise-in ${styles.head}`}>
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div className={styles.headActions}>{children}</div>}
    </header>
  );
}

/**
 * 一张卡片。有 title 时顶上一条标题栏（左边可以放 lead，如步骤序号；右边可以放 action）；
 * flush：内容自己管内边距（表格、列表、一行一行的 Row），不再套一层；foot：底下一条浅底的操作栏，按钮靠右。
 */
export function Card({
  title,
  description,
  lead,
  action,
  tone,
  flush,
  foot,
  children,
}: {
  title?: string;
  description?: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  /** danger：会造成后果的操作放在这样的卡片里，标题是红的 */
  tone?: "danger";
  flush?: boolean;
  foot?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className={`rise-in ${styles.card}`} data-tone={tone}>
      {title && (
        <div className={styles.cardHead}>
          {lead}
          <div className={styles.cardHeadText}>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children !== undefined && (flush ? children : <div className={styles.cardBody}>{children}</div>)}
      {foot && <div className={styles.cardFoot}>{foot}</div>}
    </section>
  );
}

/** 有颜色底的图标方块（一行设置、一条通知前面的那个） */
export function Tile({ icon: Icon, tone = "muted" }: { icon: LucideIcon; tone?: Tone }) {
  return (
    <span className={styles.tile} data-tone={tone} aria-hidden="true">
      <Icon size={18} />
    </span>
  );
}

/** 卡片里的一行：图标、标题（后面可以跟一个小标签）、一行说明，右边是操作；children 是展开后的内容 */
export function Row({
  icon,
  title,
  tag,
  description,
  action,
  children,
}: {
  icon: LucideIcon;
  title: ReactNode;
  tag?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={styles.row}>
      <div className={styles.rowLine}>
        <Tile icon={icon} />
        <div className={styles.rowText}>
          <strong>
            {title}
            {tag}
          </strong>
          {description && <span>{description}</span>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

/** 带圆点的状态文字 */
export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={styles.status} data-tone={tone}>
      {children}
    </span>
  );
}

/** 一排数字（我的发布顶上、主页的数据） */
export function Stats({ items }: { items: readonly { label: string; value: ReactNode }[] }) {
  return (
    <dl className={`rise-in ${styles.stats}`}>
      {items.map((s) => (
        <div key={s.label} className={styles.stat}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** 表单的一行：左边是名字（必填的带红星，下面可以有一行小字），右边是输入框；窄屏上下排 */
export function FieldRow({
  label,
  hint,
  required,
  htmlFor,
  children,
}: {
  label: string;
  hint?: ReactNode;
  required?: boolean;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.fieldRow}>
      <label htmlFor={htmlFor}>
        {label}
        {required && (
          <span className={styles.req} aria-hidden="true">
            *
          </span>
        )}
        {hint && <small>{hint}</small>}
      </label>
      <div>{children}</div>
    </div>
  );
}

/** 空列表：一句话，下面可以有一个按钮 */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={`rise-in ${styles.empty}`}>
      <p>{children}</p>
      {action}
    </div>
  );
}
