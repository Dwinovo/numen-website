"use client";
import type { ReactNode } from "react";
import { openAuth } from "@/components/auth/auth-dialog";
import { useViewer } from "@/lib/viewer";

export function ResourceDownload({
  versionId,
  className,
  children,
}: {
  versionId: string;
  className?: string;
  children: ReactNode;
}) {
  const viewer = useViewer();
  if (!viewer)
    return (
      <button
        type="button"
        className={className ?? "btn btn-sm"}
        disabled={viewer === undefined}
        onClick={() => openAuth()}
      >
        登录后{children}
      </button>
    );
  return (
    <a className={className} href={`/api/catalog/download/${versionId}`} download>
      {children}
    </a>
  );
}
