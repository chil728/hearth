"use client";

import { PageStatus } from "@/components/ui";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return <PageStatus title="無法開啟頁面" message="請檢查連線後再試一次。" onRetry={retry} />;
}
