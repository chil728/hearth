import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { createTransport } from "nodemailer";
import { z } from "zod";
import { accountEmail as email } from "@/domain/account-fields";
import { api, ApiError, body } from "@/server/http";
import { throttle } from "@/server/auth/session";
import { database } from "@/server/db/database";
import { password } from "@/server/db/schema";
import { hashPassword } from "@/server/auth/password.mjs";

const registration = z.union([
  z.strictObject({ email }),
  z.strictObject({ email, code: z.string().regex(/^[0-9]{6}$/), password }),
]);

export const POST = api(async (req) => {
  const input = registration.parse(await body(req));
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: pass, SMTP_FROM: from } = process.env;
  if (!host || !user || !pass || !from)
    throw new ApiError(503, "尚未設定驗證信服務，請聯絡管理員。");
  const { codes, users } = database();
  const address = input.email;
  const digest = (value: string) => createHmac("sha256", pass).update(value).digest("hex");
  const _id = digest(address);
  await throttle(
    `register:${process.env.HEARTH_ORIGIN ? req.headers.get("x-real-ip") : "local"}`,
    20,
  );
  if (!("code" in input)) {
    await throttle(`send:${address}`, 3);
    await throttle("mail:global", 50);
    if (await users.findOne({ "profile.email": address }, { projection: { _id: 1 } }))
      return { ok: true };
    const code = String(randomInt(1000000)).padStart(6, "0");
    const proof = digest(_id + code);
    await codes.replaceOne(
      { _id },
      { proof, remaining: 5, expiresAt: new Date(Date.now() + 600000) },
      { upsert: true },
    );
    const port = Number(process.env.SMTP_PORT || 465);
    try {
      await createTransport({
        host,
        port,
        secure: port === 465,
        requireTLS: true,
        auth: { user, pass },
        connectionTimeout: 10000,
      }).sendMail({
        from,
        to: address,
        subject: "Hearth 註冊驗證碼",
        text: `你的驗證碼是 ${code}，10 分鐘內有效。若你沒有申請註冊，請忽略這封信。`,
      });
    } catch {
      await codes.deleteOne({ _id, proof });
      throw new ApiError(503, "無法寄出驗證碼，請稍後重試。");
    }
    return { ok: true };
  }
  const attempt = await codes.findOneAndUpdate(
    { _id, remaining: { $gt: 0 }, expiresAt: { $gt: new Date() } },
    { $inc: { remaining: -1 } },
  );
  const proof = digest(_id + input.code);
  const expected = Buffer.from(attempt?.proof ?? "", "hex");
  const actual = Buffer.from(proof, "hex");
  if (
    !attempt ||
    expected.length !== actual.length ||
    !timingSafeEqual(expected, actual) ||
    !(await codes.findOneAndDelete({ _id, proof, expiresAt: { $gt: new Date() } }))
  )
    throw new ApiError(400, "驗證碼錯誤或已失效，請重新確認或重寄。");
  await users.insertOne({
    _id: randomUUID(),
    role: "成員",
    pending: true,
    active: false,
    version: 0,
    authVersion: 0,
    preferences: {},
    profile: { email: address, name: "", phone: "", note: "" },
    passwordHash: await hashPassword(input.password),
  });
  return { ok: true };
});
