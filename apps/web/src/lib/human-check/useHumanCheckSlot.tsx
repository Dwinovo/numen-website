"use client";
import type { HumanProof } from "@numen/kernel";
import { X } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { HumanCheckPresenter } from "./index";

interface Session {
  run: (mount: HTMLElement) => Promise<HumanProof | null>;
  resolve: (proof: HumanProof | null) => void;
  reject: (error: unknown) => void;
}

/**
 * 人机验证就地显示：点「获取验证码」后，验证组件浮在按钮上方的小气泡里，滑完才发送。
 * 表单把 slot 放进发起验证的框所在的 .human-check-anchor 里（气泡相对它定位）。
 * 不用服务商的弹出式：原生模态弹窗在顶层，挂在 body 上的弹窗会被登录、注册弹窗盖住；嵌在表单里就没有这个问题。
 * 做完、出错、点气泡上的叉或 cancel 都会收起。
 */
export function useHumanCheckSlot() {
  const [session, setSession] = useState<Session | null>(null);
  const current = useRef<Session | null>(null);

  const settle = useCallback((finish: (s: Session) => void) => {
    const s = current.current;
    if (!s) return;
    current.current = null;
    setSession(null);
    finish(s);
  }, []);

  const present: HumanCheckPresenter = useCallback(
    (run) =>
      new Promise<HumanProof | null>((resolve, reject) => {
        current.current?.resolve(null);
        const s = { run, resolve, reject };
        current.current = s;
        setSession(s);
      }),
    [],
  );
  const cancel = useCallback(() => settle((s) => s.resolve(null)), [settle]);

  // 表单卸载时还没做完，就当取消
  useEffect(() => () => current.current?.resolve(null), []);

  const slot: ReactNode = session ? (
    <Mount
      session={session}
      onProof={(proof) => settle((s) => s.resolve(proof))}
      onError={(e) => settle((s) => s.reject(e))}
      onCancel={cancel}
    />
  ) : null;
  return { present, cancel, slot, active: session !== null };
}

function Mount({
  session,
  onProof,
  onError,
  onCancel,
}: {
  session: Session;
  onProof: (proof: HumanProof | null) => void;
  onError: (error: unknown) => void;
  onCancel: () => void;
}) {
  const started = useRef(false);
  const ref = (el: HTMLDivElement | null) => {
    if (!el || started.current) return;
    started.current = true;
    session.run(el).then(onProof, onError);
  };
  return (
    <div className="human-check-pop">
      <div className="human-check-head">
        <span>安全验证</span>
        <button type="button" className="human-check-close" aria-label="取消验证" onClick={onCancel}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div ref={ref} className="human-check-mount" />
    </div>
  );
}
