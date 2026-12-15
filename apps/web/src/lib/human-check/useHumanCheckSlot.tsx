"use client";
import type { HumanProof } from "@numen/kernel";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { HumanCheckPresenter } from "./index";

interface Session {
  run: (mount: HTMLElement) => Promise<HumanProof | null>;
  resolve: (proof: HumanProof | null) => void;
  reject: (error: unknown) => void;
}

/**
 * 人机验证就地显示：表单把 slot 放在发起验证的框旁边，验证组件嵌在那里，不另开弹窗。
 * （原生模态弹窗在顶层，服务商挂在 body 上的弹出式验证会被登录、注册弹窗盖住；嵌在表单里就没有这个问题。）
 * 做完、出错或 cancel 都会收起。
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
    />
  ) : null;
  return { present, cancel, slot, active: session !== null };
}

function Mount({
  session,
  onProof,
  onError,
}: {
  session: Session;
  onProof: (proof: HumanProof | null) => void;
  onError: (error: unknown) => void;
}) {
  const started = useRef(false);
  const ref = (el: HTMLDivElement | null) => {
    if (!el || started.current) return;
    started.current = true;
    session.run(el).then(onProof, onError);
  };
  return <div ref={ref} className="human-check-mount rise-in" />;
}
