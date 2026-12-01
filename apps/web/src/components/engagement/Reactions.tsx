"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { postJson } from "@/lib/api";
import { onViewerChanged } from "@/lib/viewer-events";
import styles from "./engagement.module.css";

interface ReactionButton {
  kind: string;
  label: string;
  /** 点过之后的字，如「已收藏」 */
  activeLabel: string;
}

interface State {
  counts: Record<string, number>;
  mine: Record<string, boolean>;
  signedIn: boolean;
}

/**
 * 一条内容下的点赞、收藏按钮。状态在浏览器里取（页面本身能被 CDN 缓存）；
 * 点了先改界面、再提交，失败就改回来。没登录点了去登录页，登录后回到这里。
 */
export function Reactions({ target, buttons }: { target: { type: string; id: string }; buttons: ReactionButton[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`/api/engagement/reactions?type=${encodeURIComponent(target.type)}&id=${encodeURIComponent(target.id)}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? (r.json() as Promise<State>) : null))
        .then((s) => alive && s && setState(s))
        .catch(() => {});
    load();
    const off = onViewerChanged(load);
    return () => {
      alive = false;
      off();
    };
  }, [target.type, target.id]);

  async function toggle(kind: string) {
    if (!state) return;
    if (!state.signedIn) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    const on = !state.mine[kind];
    const apply = (s: State, value: boolean): State => ({
      ...s,
      mine: { ...s.mine, [kind]: value },
      counts: { ...s.counts, [kind]: Math.max(0, (s.counts[kind] ?? 0) + (value ? 1 : -1)) },
    });
    setError(null);
    setState((s) => (s ? apply(s, on) : s));
    const result = await postJson("/api/engagement/reactions", { target, kind, on });
    if (!result.ok) {
      setState((s) => (s ? apply(s, !on) : s));
      setError(result.error.message);
    }
  }

  return (
    <div className={styles.reactions}>
      {buttons.map((b) => {
        const active = state?.mine[b.kind] ?? false;
        const count = state?.counts[b.kind] ?? 0;
        return (
          <button
            key={b.kind}
            type="button"
            className={`btn ${active ? styles.reactionActive : ""}`}
            aria-pressed={active}
            disabled={!state}
            onClick={() => void toggle(b.kind)}
          >
            {active ? b.activeLabel : b.label}
            <span className={styles.reactionCount}>{count}</span>
          </button>
        );
      })}
      {error && (
        <p className={styles.reactionError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
