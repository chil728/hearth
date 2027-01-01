"use client";

import { useState } from "react";
import { Button, type Size, Text } from "../primitives/base";
import { Dialog } from "../composites/feedback/feedback";
import { Stack } from "../composites/layout/layout";
import styles from "./actions.module.css";

type ActionProps = {
  onCancel: () => void;
  cancelLabel?: string;
  submitLabel: string;
  pendingLabel?: string;
  disabled?: boolean;
  pending?: boolean;
  size?: Size;
  onDelete?: () => void;
} & (
  | { form?: string; onConfirm?: never; destructive?: never }
  | { form?: never; onConfirm: () => void; destructive?: boolean }
);

export function FormActions({
  onCancel, cancelLabel = "取消", submitLabel, pendingLabel = "儲存中…",
  pending, disabled, size = "md", form, onConfirm, onDelete, destructive,
}: ActionProps) {
  return (
    <div className={styles.actions}>
      {onDelete && (
        <Button size={size} variant="danger" disabled={pending} aria-haspopup="dialog" onClick={onDelete}>
          刪除
        </Button>
      )}
      <div className={styles.pair}>
        <Button size={size} variant="ghost" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button
          size={size}
          variant={destructive ? "danger" : "primary"}
          type={onConfirm ? "button" : "submit"}
          form={form}
          disabled={pending || disabled}
          aria-busy={pending || undefined}
          onClick={onConfirm}
        >
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel, open, onClose, onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  async function confirm() {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
    } finally {
      setPending(false);
    }
  }
  return (
    <Dialog title={title} open={open} onClose={onClose} pending={pending}>
      <Stack gap={24}>
        <Text>{message}</Text>
        <FormActions
          destructive
          submitLabel={confirmLabel}
          pending={pending}
          pendingLabel="處理中…"
          onCancel={onClose}
          onConfirm={confirm}
        />
      </Stack>
    </Dialog>
  );
}
