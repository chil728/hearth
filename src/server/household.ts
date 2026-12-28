import { randomUUID } from "node:crypto";
import { ApiError, authorize, body, issueSession, throttle } from "./auth";
import { database } from "./db";
import { hashPassword, matches } from "./password.mjs";
import { mutation, type User, type Session, type Mutation } from "./schema";

function check(count: number | boolean) {
  if (!count) throw new ApiError(409, "資料已變更，請重新整理後再試。");
}
function admin(user: User) {
  if (user.role !== "管理員") throw new ApiError(403, "只有管理員可以執行這項操作。");
}

export async function readHousehold() {
  const { user, session } = await authorize();
  const { users, homes, sessions } = database();
  const preferences = {
    theme: "system" as const,
    mode: "expanded" as const,
    scale: "md" as const,
    language: "zh-Hant" as const,
    timeFormat: "24h" as const,
    period: "30" as const,
    plot: "bars" as const,
    view: "week" as const,
    calendarPanel: true,
    hiddenCategories: [] as string[],
    colors: {} as Record<string, string>,
    ...user.preferences,
  };
  const [home, people, devices] = await Promise.all([
    homes.findOne({ _id: "home" }),
    users.find({ active: true }, { projection: { role: 1, profile: 1 } }).toArray(),
    sessions
      .find({ userId: user._id, authVersion: user.authVersion, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 })
      .toArray(),
  ]);
  if (!home) throw new ApiError(503, "請先初始化家庭空間。");
  return {
    profile: { id: user._id, role: user.role, ...user.profile },
    version: user.version,
    preferences,
    members: people.map(({ _id, role, profile }) => ({
      id: _id,
      role,
      name: profile.name,
      src: profile.src,
      note: profile.note,
      email: user.role === "管理員" || _id === user._id ? profile.email : "",
    })),
    home: { name: home.name, timezone: home.timezone },
    homeVersion: home.version,
    sessions: devices.map(({ _id, device, createdAt }) => ({
      id: _id,
      device,
      current: _id === session._id,
      location: "登入時間",
      lastActive: createdAt.toLocaleString(preferences.language === "en" ? "en-US" : "zh-TW", {
        timeZone: home.timezone,
        hour12: preferences.timeFormat === "12h",
        dateStyle: "medium",
        timeStyle: "short",
      }),
    })),
  };
}
export type Snapshot = Awaited<ReturnType<typeof readHousehold>>;

async function apply(user: User, session: Session, change: Mutation) {
  const { users, homes, sessions } = database();
  const owner = user._id;
  switch (change.type) {
    case "preferences": {
      // Each control owns its field. A theme change must not replace profile or calendar edits.
      const fields = Object.fromEntries(
        Object.entries(change.preferences).map(([key, value]) => [`preferences.${key}`, value]),
      );
      check(
        (
          await users.updateOne(
            { _id: owner, active: true, authVersion: user.authVersion },
            { $set: fields },
          )
        ).matchedCount,
      );
      break;
    }
    case "user": {
      check(change.version === user.version);
      const fields = Object.fromEntries(
        Object.entries(change.preferences ?? {}).map(([key, value]) => [
          `preferences.${key}`,
          value,
        ]),
      );
      const result = await users.updateOne(
        { _id: owner, active: true, authVersion: user.authVersion, version: change.version },
        { $set: { ...fields, profile: change.profile ?? user.profile }, $inc: { version: 1 } },
      );
      check(result.matchedCount);
      break;
    }
    case "home": {
      admin(user);
      const result = await homes.updateOne(
        { _id: "home", version: change.version },
        { $set: change.home, $inc: { version: 1 } },
      );
      check(result.matchedCount);
      break;
    }
    case "addMember": {
      admin(user);
      const { name, email, password } = change;
      await users.insertOne({
        _id: randomUUID(),
        profile: { name, email, phone: "", note: "" },
        role: "成員",
        active: true,
        passwordHash: await hashPassword(password),
        authVersion: 0,
        version: 0,
        preferences: {},
      });
      break;
    }
    case "removeMember": {
      admin(user);
      check(
        (
          await users.updateOne(
            { _id: change.id, role: "成員", active: true },
            { $set: { active: false }, $inc: { authVersion: 1 } },
          )
        ).matchedCount,
      );
      await sessions.deleteMany({ userId: change.id });
      break;
    }
    case "password": {
      await throttle(`password:${owner}`, 10);
      if (!(await matches(change.current, user.passwordHash)))
        throw new ApiError(400, "目前密碼不正確。");
      if (change.current === change.password) throw new ApiError(400, "請使用不同的新密碼。");
      const passwordHash = await hashPassword(change.password);
      check(
        (
          await users.updateOne(
            { _id: owner, active: true, authVersion: user.authVersion },
            { $set: { passwordHash }, $inc: { authVersion: 1 } },
          )
        ).matchedCount,
      );
      await sessions.deleteMany({ userId: owner, authVersion: user.authVersion });
      await issueSession({ ...user, authVersion: user.authVersion + 1 }, session.device);
      break;
    }
    case "revoke": {
      if (change.id === session._id) throw new ApiError(400, "請使用登出功能。");
      await sessions.deleteMany({
        userId: owner,
        _id: change.id === "others" ? { $ne: session._id } : change.id,
      });
      break;
    }
  }
}

export async function updateHousehold(req: Request) {
  const { user, session } = await authorize();
  if (req.headers.get("x-hearth-user") !== user._id)
    throw new ApiError(401, "登入帳號已切換，請重新登入。");
  const change = mutation.parse(await body(req));
  await apply(user, session, change);
  return { ok: true };
}
