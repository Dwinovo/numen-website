import type { HumanProof } from "@numen/kernel";
import { createRoot } from "react-dom/client";
import { Dialog } from "@/components/site/Dialog";

/**
 * 人机验证放在我们自己的弹窗里做。原生模态弹窗（showModal）在浏览器的顶层，页面上别的东西都被盖住、点不到，
 * 包括服务商自己挂在 body 上的弹窗；从登录、注册弹窗里发起验证时，就会被挡在后面。
 * 所以验证组件嵌进这个弹窗：它后打开，叠在最上面。用户关掉它算取消，返回 null。
 */
export function inHumanCheckDialog(
  run: (mount: HTMLElement) => Promise<HumanProof | null>,
): Promise<HumanProof | null> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  return new Promise<HumanProof | null>((resolve, reject) => {
    let started = false;
    const mount = (el: HTMLDivElement | null) => {
      if (!el || started) return;
      started = true;
      run(el).then(resolve, reject);
    };
    root.render(
      <Dialog title="安全验证" onClose={() => resolve(null)}>
        <p className="sub">完成下面的验证后，验证码就会发出</p>
        <div ref={mount} className="human-check-mount" />
      </Dialog>,
    );
  }).finally(() => {
    root.unmount();
    host.remove();
  });
}
