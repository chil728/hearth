"use client";

import { useState } from "react";
import { Button, type Size, type Tone, Text } from "../primitives/base";
import { Alert, Dialog } from "../composites/feedback/feedback";
import { Stack } from "../composites/layout/layout";
import styles from "./actions.module.css";

type ActionProps = {
  onCancel: () => void;
  cancelLabel?: string;
  submitLabel: string;
  pendingLabel?: string;
  disabled?: boolean;
  pending?: boolean;
  tone?: Tone;
  size?: Size;
  onDelete?: () => void;
} & (
  | { form?: string; onConfirm?: never }
  | { form?: never; onConfirm: () => void }
);

export function FormActions({
  onCancel, cancelLabel = "取消", submitLabel, pendingLabel = "儲存中…",
  pending, disabled, size = "md", form, onConfirm, onDelete, tone = "info",
}: ActionProps) {
  return (
    <div className={styles.actions}>
      {onDelete && (
        <Button size={size} variant="secondary" tone="danger" disabled={pending} aria-haspopup="dialog" onClick={onDelete}>
          刪除
        </Button>
      )}
      <div className={styles.pair}>
        <Button size={size} variant="ghost" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button
          size={size}
          tone={tone}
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
  title, message, confirmLabel, open, onClose, onConfirm, onSaveDraft, tone = "danger",
}: {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: Tone;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  onSaveDraft?: () => boolean;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!open && failed) setFailed(false);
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
      <Stack fullWidth gap={24}>
        <Text>{message}</Text>
        {failed && <Alert tone="danger">無法儲存草稿，請返回編輯並保留內容。</Alert>}
        {onSaveDraft ? (
          <div className={styles.choices}>
            <Button variant="ghost" onClick={onClose}>繼續編輯</Button>
            <Button variant="secondary" tone={tone} onClick={confirm}>{confirmLabel}</Button>
            <Button onClick={() => setFailed(!onSaveDraft())}>儲存草稿</Button>
          </div>
        ) : (
          <FormActions
            tone={tone}
            submitLabel={confirmLabel}
            pending={pending}
            pendingLabel="處理中…"
            onCancel={onClose}
            onConfirm={confirm}
          />
        )}
      </Stack>
    </Dialog>
  );
}
