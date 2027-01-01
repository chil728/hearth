"use client";

import { Loading } from "../composites/feedback/feedback";
import { Button, Icon } from "../primitives/base";
import { HearthLandscape } from "../primitives/hearth-landscape";
import styles from "./page-status.module.css";

const pages = {
  404: { title: "找不到這個頁面", message: "請檢查網址，或從首頁重新開始。" },
  403: { title: "沒有存取權限", message: "如需開啟這個頁面，請聯絡管理員。" },
};

type PageStatusProps = { embedded?: boolean } & (
  | { code: keyof typeof pages }
  | { title: string; detail?: string; message?: string; onRetry?: () => void }
);

export function PageStatus(props: PageStatusProps) {
  const { embedded } = props;
  const Container = embedded ? "div" : "main";
  const Heading = embedded ? "h3" : "h1";
  const { title, message } = "code" in props ? pages[props.code] : props;
  return (
    <Container className={styles.page} data-embedded={embedded}>
      {message ? (
        <>
          {"code" in props ? (
            <div className={styles.art}>
              <HearthLandscape code={props.code} />
            </div>
          ) : (
            <Icon name="error-outline" />
          )}
          <div>
            <Heading>
              {"code" in props && <span className={styles.srOnly}>{props.code} </span>}
              {title}
            </Heading>
            <p role={"code" in props ? undefined : "alert"}>{message}</p>
          </div>
          {"code" in props ? (
            <Button href="/" size="lg" icon="home-outline">回到首頁</Button>
          ) : (
            <Button size="lg" onClick={props.onRetry ?? (() => window.location.reload())}>
              重新載入
            </Button>
          )}
        </>
      ) : (
        <Loading size="lg" label={title} detail={"detail" in props ? props.detail : undefined} />
      )}
    </Container>
  );
}
