"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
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
  href,
  defer,
  children,
}: {
  title: string;
  name: string;
  sample: string;
  wide?: boolean;
  stretch?: boolean;
  href?: string;
  defer?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const article = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(!defer);
  useEffect(() => {
    if (ready || !defer || !article.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setReady(true);
    }, { rootMargin: "500px 0px" });
    observer.observe(article.current);
    return () => observer.disconnect();
  }, [defer, ready]);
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
    <article className={styles.preview} ref={article} data-wide={wide} onFocusCapture={() => setReady(true)}>
      <div className={styles.top}>
        <h2>
          {title}
          <span lang="en">{name}</span>
        </h2>
        {href && <IconButton href={href} label={`單獨查看${title}`} icon="open-in-new" />}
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
        {ready || !defer ? children : <div className={styles.reserve} aria-hidden="true" />}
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
