import { randomUUID } from "node:crypto";
import { ApiError, body } from "../http";
import { authorize, issueSession, throttle } from "../auth/session";
import { database } from "../db/database";
import { hashPassword, matches } from "../auth/password.mjs";
import { mutation, type User, type Session, type Mutation } from "../db/schema";

function check(count: number | boolean) {
  if (!count) throw new ApiError(409, "資料已變更，請重新整理後再試。");
}
function admin(user: User) {
  if (user.role !== "管理員") throw new ApiError(403, "只有管理員可以執行這項操作。");
}

export async function readWorkspace() {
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
  const [storedSpace, people, devices, applications] = await Promise.all([
    user.role === "管理員" ? homes.findOne({ _id: "home" }) : user.personalHome,
    users.find({ active: true }, { projection: { role: 1, profile: 1 } }).toArray(),
    sessions
      .find({ userId: user._id, authVersion: user.authVersion, expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 })
      .toArray(),
    user.role === "管理員"
      ? users
          .find({ pending: true, active: false }, { projection: { "profile.email": 1 } })
          .toArray()
      : [],
  ]);
  const home = storedSpace ?? { name: "預設空間", timezone: "Asia/Taipei", version: 0 };
  return {
    records: user.records ?? { events: [], ledger: {} },
    recordVersion: user.recordVersion ?? 0,
    applications: applications.map((row) => ({ id: row._id, email: row.profile.email })),
    googleLinked: !!user.googleId,
    details: user.details,
    profile: { id: user._id, role: user.role, ...user.profile },
    version: user.version,
    preferences,
    members: people.map(({ _id, role, profile }) => ({
      id: _id,
      role,
      name: profile.name || "新成員",
      src: profile.src,
      note: _id === user._id ? profile.note : "",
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
export type Snapshot = Awaited<ReturnType<typeof readWorkspace>>;

async function apply(user: User, session: Session, change: Mutation) {
  const { users, homes, sessions } = database();
  const owner = user._id;
  switch (change.type) {
    case "records": {
      const result = await users.updateOne(
        {
          _id: owner,
          active: true,
          authVersion: user.authVersion,
          recordVersion: change.version || { $exists: false },
        },
        { $set: { records: change.records }, $inc: { recordVersion: 1 } },
      );
      check(result.matchedCount);
      break;
    }
    case "preferences": {
      // Each control owns its field. A theme change must not replace profile or calendar edits.
      const fields = Object.fromEntries(
        Object.entries(change.preferences).map(([key, value]) => [`preferences.${key}`, value]),
      );
      // Check the submitted baseline in the write itself, including first-time saves.
      // Compare fields by name because BSON subdocuments are sensitive to key order.
      const expected: Record<string, unknown> = {};
      for (const key of ["calendar", "accounting"] as const) {
        const before = change.expected?.[key];
        if (!change.preferences[key] || before === undefined) continue;
        if (before === null) expected[`preferences.${key}`] = { $exists: false };
        else for (const [field, value] of Object.entries(before)) {
          expected[`preferences.${key}.${field}`] = value;
        }
      }
      const result = await users.updateOne(
        { _id: owner, active: true, authVersion: user.authVersion, ...expected },
        { $set: fields },
      );
      if (!result.matchedCount) throw new ApiError(409, "偏好已更新，請核對最新設定再儲存。");
      break;
    }
    case "user": {
      if (change.profile && change.profile.email !== user.profile.email)
        throw new ApiError(400, "無法直接變更登入信箱。");
      check(change.version === user.version);
      const fields = Object.fromEntries(
        Object.entries(change.preferences ?? {}).map(([key, value]) => [
          `preferences.${key}`,
          value,
        ]),
      );
      const detailFields =
        change.details && user.details
          ? { "details.age": change.details.age, "details.gender": change.details.gender }
          : {};
      const result = await users.updateOne(
        { _id: owner, active: true, authVersion: user.authVersion, version: change.version },
        {
          $set: { ...fields, ...detailFields, profile: change.profile ?? user.profile },
          $inc: { version: 1 },
        },
      );
      check(result.matchedCount);
      break;
    }
    case "home": {
      if (user.role !== "管理員") {
        check(
          (
            await users.updateOne(
              {
                _id: owner,
                active: true,
                authVersion: user.authVersion,
                "personalHome.version": change.version || { $exists: false },
              },
              {
                $set: { personalHome: { ...change.home, _id: owner, version: change.version + 1 } },
              },
            )
          ).matchedCount,
        );
        break;
      }
      const result = await homes.updateOne(
        { _id: "home", version: change.version },
        { $set: change.home, $inc: { version: 1 } },
        { upsert: change.version === 0 },
      );
      check(result.matchedCount || result.upsertedCount);
      break;
    }
    case "review": {
      admin(user);
      const filter = { _id: change.id, role: "成員" as const, pending: true, active: false };
      if (change.approve)
        check(
          (await users.updateOne(filter, { $set: { active: true }, $unset: { pending: "" } }))
            .matchedCount,
        );
      else check((await users.deleteOne(filter)).deletedCount);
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
        mustChangePassword: true,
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
            {
              $set: { passwordHash },
              $unset: { mustChangePassword: "" },
              $inc: { authVersion: 1 },
            },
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

export async function updateWorkspace(req: Request) {
  const { user, session } = await authorize();
  if (req.headers.get("x-hearth-user") !== user._id)
    throw new ApiError(401, "登入帳號已切換，請重新登入。");
  const change = mutation.parse(await body(req, 2 * 1024 * 1024));
  await apply(user, session, change);
  return { ok: true };
}
