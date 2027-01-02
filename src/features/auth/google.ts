export async function startGoogle(link = false, returnTo?: "setup" | "settings") {
  const response = await fetch("/api/google", {
    method: "POST",
    signal: AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ link, ...(link && returnTo ? { returnTo } : {}) }),
  }).catch(() => {
    throw new Error("暫時無法連上 Google，請稍後重試。");
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.url) throw new Error(data?.error || "無法開啟 Google 登入，請重試。");
  window.location.assign(data.url);
}
