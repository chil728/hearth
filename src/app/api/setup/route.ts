import { MongoServerError } from "mongodb";
import { z } from "zod";
import { details, passwordSchema } from "@/domain/account-fields";
import { preferences } from "@/domain/preferences";
import { api, ApiError, body } from "@/server/http";
import { accountSession, issueSession, throttle } from "@/server/auth/session";
import { database } from "@/server/db/database";
import { hashPassword, matches } from "@/server/auth/password.mjs";

const passwordPayload = z.strictObject({
  type: z.literal("password"),
  password: passwordSchema,
});

const detailsPayload = details.extend({
  type: z.literal("details").optional(),
  preferences: preferences.optional(),
});

const setupPayload = z.union([passwordPayload, detailsPayload]);

export const POST = api(async (req) => {
  const who = await accountSession();
  if (!who || req.headers.get("x-hearth-user") !== who.user._id)
    throw new ApiError(401, "請重新登入。");
  const input = setupPayload.parse(await body(req));
  const { user, session } = who;
  const { users, sessions } = database();

  if (input.type === "password") {
    if (!user.mustChangePassword) throw new ApiError(409, "已完成密碼設定，請前往帳號安全頁面變更。");
    await throttle(`setup-password:${user._id}`, 10);
    if (await matches(input.password, user.passwordHash))
      throw new ApiError(400, "新密碼不可與目前密碼相同。");
    const passwordHash = await hashPassword(input.password);
    const result = await users.updateOne(
      { _id: user._id, active: true, authVersion: user.authVersion, mustChangePassword: true },
      {
        $set: { passwordHash },
        $unset: { mustChangePassword: "" },
        $inc: { authVersion: 1 },
      },
    );
    if (!result.matchedCount) throw new ApiError(409, "資料已變更，請重新整理。");
    await sessions.deleteMany({ userId: user._id, authVersion: user.authVersion });
    await issueSession({ ...user, authVersion: user.authVersion + 1 }, session.device);
    return { ok: true, next: user.details ? "/" : "/setup" };
  }

  if (user.mustChangePassword) throw new ApiError(403, "請先設定新密碼。");

  const { username, age, gender, preferences: initialPrefs } = input;
  const prefFields = Object.fromEntries(
    Object.entries(initialPrefs ?? {}).map(([key, value]) => [`preferences.${key}`, value]),
  );

  try {
    const result = await users.updateOne(
      { _id: user._id, active: true, authVersion: user.authVersion, details: { $exists: false } },
      {
        $set: {
          details: { username, age, gender },
          "profile.name": user.profile.name || username,
          ...prefFields,
        },
      },
    );
    if (!result.matchedCount) throw new ApiError(409, "資料已變更，請重新整理。");
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000)
      throw new ApiError(409, "這個用戶名已有人使用，請換一個。");
    throw error;
  }
  return { ok: true, next: "/" };
});
