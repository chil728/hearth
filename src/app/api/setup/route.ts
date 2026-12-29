import { MongoServerError } from "mongodb";
import { details } from "@/account-fields";
import { accountSession, api, ApiError, body } from "@/server/auth";
import { database } from "@/server/db";

export const POST = api(async (req) => {
  const who = await accountSession();
  if (!who || req.headers.get("x-hearth-user") !== who.user._id)
    throw new ApiError(401, "請重新登入。");
  const input = details.parse(await body(req));
  const { user } = who;
  try {
    const result = await database().users.updateOne(
      { _id: user._id, active: true, authVersion: user.authVersion, details: { $exists: false } },
      { $set: { details: input, "profile.name": user.profile.name || input.username } },
    );
    if (!result.matchedCount) throw new ApiError(409, "資料已變更，請重新整理。");
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000)
      throw new ApiError(409, "這個用戶名已有人使用，請換一個。");
    throw error;
  }
  return { ok: true };
});
