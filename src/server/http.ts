import { MongoServerError } from "mongodb";
import { ZodError } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function allowedHost(req: Request) {
  const host = req.headers.get("host");
  const origin = process.env.HEARTH_ORIGIN;
  return origin
    ? origin.startsWith("https://") && origin === `https://${host}`
    : /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(host ?? "");
}
export function api(action: (req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    let status = 200;
    let data: unknown;
    try {
      const host = req.headers.get("host");
      const origin = process.env.HEARTH_ORIGIN;
      if (
        !allowedHost(req) ||
        (req.method !== "GET" && req.headers.get("origin") !== (origin || `http://${host}`))
      ) {
        throw new ApiError(403, "請從本站操作。");
      }
      data = await action(req);
    } catch (error) {
      if (error instanceof ApiError) {
        status = error.status;
        data = { error: error.message };
      } else if (error instanceof ZodError || error instanceof SyntaxError) {
        status = 400;
        data = { error: "資料格式不正確，請檢查欄位及長度。" };
      } else if (error instanceof MongoServerError && error.code === 11000) {
        status = 409;
        data = { error: "信箱或紀錄已存在，請重新確認。" };
      } else {
        console.error("Hearth API", error instanceof Error ? error.name : "Unknown error");
        status = 503;
        data = { error: "服務暫時無法使用，請稍後再試。" };
      }
    }
    return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
  };
}
export async function body(req: Request, limit=32768) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json" || !req.body)
    throw new ApiError(415, "請使用 JSON。");
  const stream = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { done, value } = await stream.read();
    if (done) break;
    bytes += value.length;
    if (bytes > limit) {
      await stream.cancel();
      throw new ApiError(413, "內容太長，請縮短後重試。");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
