import type { Problem, ResourceKind } from "@numen/catalog/rules";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { NavIcon } from "@/components/site/NavIcon";
import { Card } from "@/components/ui/blocks";
import styles from "./publish.module.css";
import type { StepState } from "./sections";

/** 发布表单的一步：一张卡片，标题前面是序号，这一步没问题时变绿 */
export function Step({
  n,
  state,
  title,
  description,
  action,
  children,
}: {
  n: number;
  state: StepState;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card
      title={title}
      description={description}
      action={action}
      lead={
        <span className={styles.step} data-state={state} aria-hidden="true">
          {n}
        </span>
      }
    >
      {children}
    </Card>
  );
}

/** 选资源类型：三张卡片，一次选一个 */
export function KindPicker({
  kinds,
  value,
  onChange,
}: {
  kinds: readonly ResourceKind[];
  value: string;
  onChange: (key: string) => void;
}) {
  return (
    <fieldset className={styles.choices} data-layout="kinds">
      <legend className="vh">资源类型</legend>
      {kinds.map((k) => (
        <label key={k.key} className={styles.kind}>
          <input
            className="vh"
            type="radio"
            name="publish-kind"
            value={k.key}
            checked={k.key === value}
            onChange={() => onChange(k.key)}
          />
          <span className={styles.kindIcon}>
            <NavIcon name={k.key} size={18} />
          </span>
          <span className={styles.kindText}>
            <strong>{k.label}</strong>
            <span>{k.description}</span>
          </span>
          <span className={styles.radio} aria-hidden="true">
            <Check size={11} strokeWidth={3.5} />
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** 输入框下面的一行：左边是问题（红）或说明，右边可以是字数 */
export function Under({ problem, hint, count }: { problem?: Problem | undefined; hint?: ReactNode; count?: string }) {
  if (!problem && !hint && !count) return null;
  return (
    <div className={styles.under}>
      {problem ? (
        <span className={styles.underBad} role="alert">
          {problem.message}
        </span>
      ) : (
        <span>{hint}</span>
      )}
      {count && <span className={styles.counter}>{count}</span>}
    </div>
  );
}

/** 没有对应到具体位置的问题，列在卡片里 */
export function ProblemList({ items }: { items: readonly Problem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className={styles.problems} role="alert">
      {items.map((p) => (
        <li key={`${p.field}:${p.key ?? ""}:${p.message}`}>{p.message}</li>
      ))}
    </ul>
  );
}
