import { createHash, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MongoServerError } from "mongodb";
import { ZodError } from "zod";
import { database } from "./db";
import { matches } from "./password.mjs";
import { loginSchema, type User } from "./schema";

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

const secure = Boolean(process.env.HEARTH_ORIGIN);
const key = secure ? "__Host-hearth" : "hearth-local";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const lifetime = 7 * 86400;
const cookieOptions = { httpOnly: true, sameSite: "lax", secure, path: "/" } as const;

export async function accountSession() {
  const token = (await cookies()).get(key)?.value;
  if (!token) return null;
  const { sessions, users } = database();
  const session = await sessions.findOne({
    tokenHash: digest(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;
  const user = await users.findOne({
    _id: session.userId,
    active: true,
    authVersion: session.authVersion,
  });
  return user ? { user, session } : null;
}
export async function identity() {
  const who = await accountSession();
  if (who && (who.user.mustChangePassword || !who.user.details)) redirect("/setup");
  return who;
}
export async function requireLogin() {
  if (!(await identity())) redirect("/login");
}
export async function authorize() {
  const who = await accountSession();
  if (who?.user.mustChangePassword) throw new ApiError(403, "請先設定新密碼。");
  if (who && !who.user.details) throw new ApiError(403, "請先完成基本資料。");
  if (!who) throw new ApiError(401, "請重新登入。");
  return who;
}

export async function throttle(bucket: string, limit: number) {
  const interval = 10 * 60 * 1000;
  const windowId = Math.floor(Date.now() / interval);
  const result = await database().attempts.findOneAndUpdate(
    { _id: `${digest(bucket)}:${windowId}` },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((windowId + 1) * interval) } },
    { upsert: true, returnDocument: "after" },
  );
  if (!result || result.count > limit) throw new ApiError(429, "嘗試次數過多，請稍後再試。");
}
export async function issueSession(user: User, device: string) {
  const token = randomBytes(32).toString("base64url");
  await database().sessions.insertOne({
    _id: randomUUID(),
    tokenHash: digest(token),
    userId: user._id,
    authVersion: user.authVersion,
    device,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + lifetime * 1000),
  });
  (await cookies()).set(key, token, { ...cookieOptions, maxAge: lifetime });
}
let pendingLogins = 0;
export async function login(req: Request) {
  const { email, password } = loginSchema.parse(await body(req));
  await throttle(`login:${secure ? req.headers.get("x-real-ip") : "local"}`, 40);
  await throttle(`account:${email}`, 10);
  const user = await database().users.findOne(email.includes("@") ? { "profile.email": email } : { "details.username": email });
  if (pendingLogins >= 2) throw new ApiError(429, "登入服務忙碌，請稍後重試。");
  pendingLogins++;
  try {
    if (!(await matches(password, user?.passwordHash)) || !user)
      throw new ApiError(401, "帳號或密碼不正確。");
  } finally {
    pendingLogins--;
  }
  if (user.pending) throw new ApiError(403, "信箱已驗證，請等待管理員核准。");
  if (!user.active) throw new ApiError(401, "帳號或密碼不正確。");
  const agent = req.headers.get("user-agent") ?? "";
  const device = agent.match(/Windows|Android|iPhone|iPad|Macintosh|Linux/)?.[0] ?? "瀏覽器";
  await issueSession(user, device);
  return { ok: true, next: user.details && !user.mustChangePassword ? "/" : "/setup" };
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get(key)?.value;
  if (token) await database().sessions.deleteOne({ tokenHash: digest(token) });
  jar.set(key, "", { ...cookieOptions, maxAge: 0 });
  return { ok: true };
}
