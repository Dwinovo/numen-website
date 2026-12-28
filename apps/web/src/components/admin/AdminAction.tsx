"use client";
import { useId, useState } from "react";
import { Button } from "@/components/admin/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/admin/ui/dialog";
import { Label } from "@/components/admin/ui/label";
import { Textarea } from "@/components/admin/ui/textarea";
import { type ActionProps, reasonBody, reasonReady, useAction } from "@/lib/use-action";

/** 打开对话框的按钮：列表里每行都有，危险操作也只把字标红，不用整块红底；对话框里确认的按钮才用实色 */
const TRIGGER = {
  primary: { variant: "default", className: "" },
  danger: { variant: "outline", className: "text-destructive hover:text-destructive" },
  plain: { variant: "outline", className: "" },
} as const;
const SUBMIT = { primary: "default", danger: "destructive", plain: "default" } as const;

/**
 * 后台的一个操作（通过、拒绝、下架、恢复、封禁……）。要写原因或要确认的，点了先弹对话框；
 * 提交逻辑和参数同前台的 ActionForm（lib/use-action）
 */
export function AdminAction({
  endpoint,
  body = {},
  label,
  tone = "plain",
  reason,
  confirm,
  size = "sm",
}: ActionProps & { size?: "sm" | "default" }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { run, pending, error, clearError } = useAction(endpoint, body);
  const trigger = TRIGGER[tone];

  if (!reason && !confirm) {
    return (
      <span className="inline-grid gap-1">
        <Button
          size={size}
          variant={trigger.variant}
          className={trigger.className}
          disabled={pending}
          onClick={() => void run()}
        >
          {pending ? "处理中…" : label}
        </Button>
        {error && <span className="text-xs text-destructive">{error.message}</span>}
      </span>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) clearError();
      }}
    >
      <DialogTrigger asChild>
        <Button size={size} variant={trigger.variant} className={trigger.className}>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run(reasonBody(reason, text))) {
              setOpen(false);
              setText("");
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>{confirm ?? "操作会记进操作日志。"}</DialogDescription>
          </DialogHeader>
          {reason && (
            <div className="grid gap-2">
              <Label htmlFor={id}>{reason.label}</Label>
              <Textarea
                id={id}
                rows={4}
                maxLength={500}
                placeholder={reason.placeholder}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>
          )}
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error.message}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                取消
              </Button>
            </DialogClose>
            <Button type="submit" variant={SUBMIT[tone]} disabled={pending || !reasonReady(reason, text)}>
              {pending ? "处理中…" : `确认${label}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
