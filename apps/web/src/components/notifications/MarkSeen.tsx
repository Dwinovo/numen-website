"use client";
import { CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { postJson } from "@/lib/api";
import { notifyViewerChanged } from "@/lib/viewer-events";

const markRead = (ids?: string[]) => postJson("/api/notifications/read", ids ? { ids } : {});

/** 打开通知页时，把这一页显示的未读通知标为已读，页头的未读数跟着更新。这一页上仍按未读样式显示 */
export function MarkSeen({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  // biome-ignore lint/correctness/useExhaustiveDependencies: 只在这一页的未读通知变化时标一次
  useEffect(() => {
    if (ids.length === 0) return;
    void markRead(ids).then((r) => r.ok && notifyViewerChanged());
  }, [key]);
  return null;
}

/** 「全部标为已读」：包括没翻到的更早的通知 */
export function MarkAllRead() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const result = await markRead();
        setBusy(false);
        if (!result.ok) return;
        notifyViewerChanged();
        router.refresh();
      }}
    >
      <CheckCheck size={16} aria-hidden="true" />
      全部标为已读
    </button>
  );
}
