"use client";

import { type ReactNode, useState } from "react";
import { Button, IconButton } from "../primitives/base";
import { Dialog, useToast } from "../composites/feedback/feedback";
import { Stack } from "../composites/layout/layout";
import styles from "./preview.module.css";

export function Preview({
  title,
  name,
  sample,
  wide,
  stretch,
  children,
}: {
  title: string;
  name: string;
  sample: string;
  wide?: boolean;
  stretch?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { notify, toast, dismiss } = useToast();
  const code = `import { ${name} } from "@/components/ui";\n\n${sample}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      notify("已複製程式碼", "success");
    } catch {
      notify("請選取程式碼後手動複製。", "warning");
    }
  }
  return (
    <article className={styles.preview} data-wide={wide}>
      <div className={styles.top}>
        <h2>
          {title}
          <span lang="en">{name}</span>
        </h2>
        {sample && (
          <IconButton
            label={`查看 ${name} 程式碼`}
            icon="code"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          />
        )}
      </div>
      <div className={styles.stage} data-stretch={stretch}>
        {children}
      </div>
      <Dialog
        title={name}
        open={open}
        onClose={() => {
          dismiss();
          setOpen(false);
        }}
      >
        <Stack>
          <pre className={styles.code}>
            <code>{code}</code>
          </pre>
          <Stack direction="row" justify="end">
            <Button icon="content-copy" onClick={copy}>
              複製程式碼
            </Button>
          </Stack>
        </Stack>
        {toast}
      </Dialog>
    </article>
  );
}
