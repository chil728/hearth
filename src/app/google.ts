export async function startGoogle(link = false, returnTo?: "setup" | "settings") {
  const response = await fetch("/api/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ link, ...(link && returnTo ? { returnTo } : {}) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  window.location.assign(data.url);
}
