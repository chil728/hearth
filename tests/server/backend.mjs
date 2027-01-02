import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";
import { once } from "node:events";
import { dataDir } from "../../src/server/config.mjs";
import { client, isAtlasClient } from "../../src/server/db/mongo.mjs";

// Only use the separate integration instance, never the household's database.
const dir = join(dataDir(), "integration");
process.env.HEARTH_DATA_DIR = dir;
process.env.HEARTH_MONGO_PORT = "27019";
const origin = "https://127.0.0.1:8443";
process.env.HEARTH_ORIGIN = origin;
const secret=randomUUID();
Object.assign(process.env,{SMTP_HOST:"127.0.0.1",SMTP_USER:"test",SMTP_PASSWORD:secret,SMTP_FROM:"test@example.com",GOOGLE_CLIENT_ID:"test",GOOGLE_CLIENT_SECRET:secret});
const adminPassword = readFileSync(
  join(
    dir,
    readdirSync(dir).find((name) => name.startsWith("first-login-")),
  ),
  "utf8",
).trim();
const mongo = client();
assert.equal(isAtlasClient(mongo), false, "Backend fixtures require a local database");
const db = mongo.db();
const adminEmail = "test-admin@example.com";
const testAdmin = await db.collection("users").findOne({ "profile.email": adminEmail, role: "管理員" });
assert.ok(testAdmin);
await db.collection("attempts").deleteMany({});
await assert.rejects(db.collection("users").insertOne({ _id: "invalid" }), { code: 121 });
const next = (await import("next")).default;
const app = next({ dev: false, hostname: "127.0.0.1", port: 3101 });
await app.prepare();
const handler = app.getRequestHandler();
const server = createServer((req, res) => handler(req, res));
server.listen(3101, "127.0.0.1");
await once(server, "listening");
const call = (method, path, { token = "", id = "", body, source = origin } = {}) =>
  fetch(origin + path, {
    method,
    headers: {
      Origin: source,
      Cookie: token,
      "Content-Type": "application/json",
      "X-Hearth-User": id,
    },
    body: JSON.stringify(body),
    redirect: "manual",
  });
const login = (email, password) => call("POST", "/api/session", { body: { email, password } });
const cookie = (r) => r.headers.get("set-cookie")?.split(";")[0];
const get = (token) => call("GET", "/api/workspace", { token });
const patch = (token, id, body) => call("PATCH", "/api/workspace", { token, id, body });
const status = async (response, code) => {
  const result = await response;
  if (result.status !== code)
    throw new Error(
      "Expected " + code + " got " + result.status + " " + (await result.text()).slice(0, 150),
    );
  return result;
};
try {
  await status(call("GET", "/"), 200);
  for (const page of ["/settings", "/calendar", "/system"])
    assert.equal((await status(call("GET", page), 307)).headers.get("location"), "/login");
  await status(get(""), 401);
  await status(call("GET", "/api/system"), 401);
  await status(call("POST", "/api/system"), 401);
  await status(call("POST", "/api/session", { source: "https://example.com", body: {} }), 403);
  await status(login(adminEmail, "invalid"), 401);
  // Keep the isolated fixture usable on subsequent runs without a hard-coded password.
  const newPassword = `Test1-${adminPassword}`;
  const res = await status(login(adminEmail, testAdmin.mustChangePassword ? adminPassword : newPassword), 200);
  let token = cookie(res);
  for (const part of ["HttpOnly", "Secure", "SameSite=lax", "__Host-hearth="])
    assert.ok(res.headers.get("set-cookie").includes(part));
  const setup=(token,id,username)=>call("POST","/api/setup",{token,id,body:{username,age:30,gender:"不透露"}});
  const setupPassword=(token,id,next)=>call("POST","/api/setup",{token,id,body:{type:"password",password:next}});
  if (testAdmin.mustChangePassword) {
    await status(get(token), 403);
    const pwRes = await status(setupPassword(token, "admin", newPassword), 200);
    await status(get(token), 401);
    token = cookie(pwRes);
  }
  if (!testAdmin.details) {
    await status(setup(token, "admin", "test-admin"), 200);
  }
  const oauth=await status(call("POST","/api/google",{body:{link:false}}),200);
  const authUrl=new URL((await oauth.json()).url);
  assert.equal(authUrl.searchParams.get("redirect_uri"),origin+"/api/google");
  const invalid=await status(call("GET","/api/google?code=invalid&state=wrong",{token:cookie(oauth)}),303);
  assert.match(invalid.headers.get("location"),/google=failed/);
  const state = await (await status(get(token), 200)).json();
  for (const method of ["GET", "PATCH"]) {
    await status(call(method, "/api/household", { token }), 404);
  }
  assert.equal(state.profile.role, "管理員");
  const spaces = db.collection("households");
  const original = await spaces.findOneAndDelete({ _id: "home" });
  assert.ok(original);
  try {
    const solo = await (await status(get(token), 200)).json();
    assert.equal(solo.profile.id, state.profile.id);
    assert.equal(solo.home.timezone, "Asia/Taipei");
    await status(patch(token, solo.profile.id, {
      type: "home", home: solo.home, version: solo.homeVersion,
    }), 200);
  } finally {
    await spaces.replaceOne({ _id: "home" }, original, { upsert: true });
  }
  const overview = await (await status(call("GET", "/api/system", { token }), 200)).json();
  assert.equal(overview.atlas, false);
  assert.ok(overview.dataBytes >= 0 && overview.indexBytes >= 0);
  for (const secret of ["backup.key", "passwordHash", "mongo.json", "tokenHash", adminEmail])
    assert.ok(!JSON.stringify(overview).includes(secret));
  await status(
    call("POST", "/api/system", { token, id: state.profile.id, source: "https://example.com" }),
    403,
  );
  await status(call("POST", "/api/system", { token, id: state.profile.id }), 400);
  await status(patch(token, state.profile.id, { type: "event" }), 400);
  await status(patch(token, state.profile.id, { type: "entry" }), 400);
  for (const key of ["passwordHash", "tokenHash", "googleId"])
    assert.ok(!JSON.stringify(state).includes('"' + key + '"'));
  const admin = (change) => patch(token, state.profile.id, change);
  await status(admin({ type: "home", home: state.home, version: state.homeVersion }), 200);
  await status(admin({ type: "home", home: state.home, version: state.homeVersion }), 409);
  const email = randomUUID() + "@example.com";
  const initialMemberPw = "M0" + randomBytes(18).toString("hex");
  const password = "H1" + randomBytes(18).toString("hex");
  await status(admin({ type: "addMember", name: "測試成員", email, password: initialMemberPw }), 200);
  let member = cookie(await status(login(email, initialMemberPw), 200));
  const id=(await db.collection("users").findOne({"profile.email":email}))._id;
  await status(get(member),403);
  await status(setup(member,id,"TEST-ADMIN"),403);
  member = cookie(await status(setupPassword(member,id,password),200));
  await status(setup(member,id,"TEST-ADMIN"),409);
  const handle="member"+id.slice(0,8);
  await status(setup(member,id,handle),200);
  const other = cookie(await status(login(handle.toUpperCase(), password), 200));
  const account = await (await get(member)).json();
  assert.equal(account.profile.role, "成員");
  await status(call("GET", "/api/system", { token: member }), 403);
  await status(call("POST", "/api/system", { token: member, id: account.profile.id }), 403);
  const denied = await status(call("GET", "/system", { token: member }), 403);
  // The 403 heading renders on the client and is covered by tests/ui/status.spec.ts.
  assert.ok(!(await denied.text()).includes(adminEmail));
  assert.ok(!JSON.stringify(account).includes(adminEmail));
  const change = (body) => patch(member, account.profile.id, body);
  await status(change({ type: "home", home: {...state.home,name:"Private"}, version: 0 }), 200);
  assert.deepEqual((await (await get(token)).json()).home,state.home);
  const privateTitle=randomUUID();
  const records={events:[{id:"a",title:privateTitle,date:"2026-12-30",startTime:"10:00",endTime:"11:00",categoryId:"general",participantIds:["admin"]}],
    ledger:{TWD:[{id:"b",title:privateTitle,date:"2026-12-30",amount:123,kind:"expense",category:"food"}]}};
  await status(change({type:"records",version:0,records}),200);
  await status(change({type:"records",version:0,records}),409);
  await status(patch(token,id,{type:"records",version:1,records}),401);
  assert.deepEqual((await (await get(other)).json()).records,records);
  assert.ok(!JSON.stringify(await (await get(token)).json()).includes(privateTitle));
  const applicant=randomUUID()+"@example.com";
  const digest=value=>createHmac("sha256",secret).update(value).digest("hex");
  const key=digest(applicant);
  await db.collection("codes").insertOne({_id:key,proof:digest(key+"012345"),remaining:5,expiresAt:new Date(Date.now()+600000)});
  const register=code=>call("POST","/api/register",{body:{email:applicant,password,code}});
  await status(register("000000"),400);
  await status(register("012345"),200);
  await status(register("012345"),400);
  await status(login(applicant,password),403);
  const pending=(await (await get(token)).json()).applications.find(row=>row.email===applicant);
  assert.ok(pending);
  assert.ok(!JSON.stringify(await (await get(member)).json()).includes(applicant));
  const review={type:"review",id:pending.id,approve:true};
  await status(change(review),403);
  await status(admin(review),200);
  await status(admin(review),409);
  await status(login(applicant,password),200);
  await status(change({ type: "user", version: 0, role: "管理員" }), 400);
  await status(change({ type: "user", preferences: { theme: "dark" }, version: 0 }), 200);
  assert.equal((await (await get(member)).json()).preferences.theme, "dark");
  const setPreferences = (preferences) => change({ type: "preferences", preferences });
  const tiles = ["records", "trend", "balance", "calendar", "agenda", "members", "categories"].map(
    (id, index) => ({
      id,
      lane: index === 0 ? "top" : "left",
      width: index ? 50 : 100,
      height: index ? 240 : 0,
      hidden: id === "members",
    }),
  );
  const settings = {
    sidebarWidth: 208,
    settingsWidth: 264,
    calendarWidth: 356,
    inspectorWidth: 432,
    overviewLayout: { split: 52, tiles },
    plot: "line",
    period: "14",
    view: "day",
    calendarPanel: false,
    colors: { chores: "#124ABC" },
    hiddenCategories: ["general", "outing"],
    calendar: {
      weekStart: "mon",
      showWeekends: false,
      density: "compact",
      startHour: 7,
      endHour: 22,
      notificationChannel: "in-app",
      advanceMinutes: 15,
      instantChangeAlert: false,
      weeklyDigest: false,
    },
    accounting: {
      currency: "HKD",
      settlementDay: 2,
      monthlyBudget: 8400,
      alertThreshold: 80,
      monthEndReminder: true,
    },
  };
  await status(setPreferences(settings), 200);
  // Calendar and accounting drafts share one save. If either baseline is stale,
  // reject the whole change, including unrelated fields in the same request.
  for (const expected of [
    { calendar: null },
    { accounting: { ...settings.accounting, currency: "TWD" } },
    { calendar: { ...settings.calendar, showWeekends: true } },
  ]) {
    await status(change({
      type: "preferences",
      expected,
      preferences: {
        accounting: { ...settings.accounting, monthlyBudget: 16000 },
        calendar: { ...settings.calendar, density: "comfortable" },
      },
    }), 409);
  }
  assert.deepEqual((await (await get(member)).json()).preferences.calendar, settings.calendar);
  const responses = await Promise.all([8000, 9000].map((monthlyBudget) => change({
    type: "preferences",
    expected: { accounting: settings.accounting },
    preferences: { accounting: { ...settings.accounting, monthlyBudget } },
  })));
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
  const current = (await (await get(member)).json()).preferences.accounting;
  assert.ok([8000, 9000].includes(current.monthlyBudget));
  await status(change({
    type: "preferences", expected: { accounting: current }, preferences: { accounting: settings.accounting },
  }), 200);
  await Promise.all([
    status(setPreferences({ scale: "lg" }), 200),
    status(setPreferences({ timeFormat: "12h" }), 200),
  ]);
  const latest = await (await get(other)).json();
  assert.deepEqual(latest.preferences, {
    ...account.preferences,
    theme: "dark",
    ...settings,
    scale: "lg",
    timeFormat: "12h",
  });
  assert.equal(latest.version, 1);
  assert.deepEqual((await (await get(token)).json()).preferences, state.preferences);
  for (const invalid of [
    {},
    { sidebarWidth: 361 },
    { settingsWidth: 124 },
    { calendarWidth: 1.5 },
    { inspectorWidth: -8 },
    { overviewLayout: { split: 100, tiles } },
    { overviewLayout: { split: 60, tiles: tiles.slice(1) } },
    { overviewLayout: { split: 60, tiles: [tiles[1], ...tiles.slice(1)] } },
    { overviewLayout: { split: 60, tiles: tiles.map((t) => ({ ...t, hidden: true })) } },
    { overviewLayout: { split: 60, tiles: tiles.map((t) => ({ ...t, height: 1201 })) } },
    { overviewLayout: { split: 60, tiles: tiles.map((t) => ({ ...t, width: 0 })) } },
    { systemLayout: { split: 60, tiles } },
    { colors: { outing: "black" } },
    { colors: { unknown: "#FFFFFF" } },
    { events: [] },
    { hiddenCategories: ["family", "family"] },
    { accounting: { ...settings.accounting, settlementDay: 30 } },
    { calendar: { ...settings.calendar, events: [] } },
  ])
    await status(setPreferences(invalid), 400);
  await status(
    patch(member, state.profile.id, { type: "preferences", preferences: { theme: "light" } }),
    401,
  );
  assert.deepEqual((await (await get(other)).json()).preferences, latest.preferences);
  await status(change({ type: "revoke", id: "others" }), 200);
  await status(get(other), 401);
  const nextPassword = "H2" + randomBytes(18).toString("hex");
  const rotated = cookie(
    await status(change({ type: "password", current: password, password: nextPassword }), 200),
  );
  await status(get(member), 401);
  await status(get(rotated), 200);
  await status(login(email, password), 401);
  await status(admin({ type: "removeMember", id: account.profile.id }), 200);
  await status(get(rotated), 401);
  await status(login(email, nextPassword), 401);
  await status(call("DELETE", "/api/session", { token }), 200);
  await status(get(token), 401);
  console.log(
    "HTTPS authentication, roles, admin system access, account preferences, module layouts, stale writes, password rotation, revocation and logout passed",
  );
} finally {
  server.closeAllConnections();
  server.close();
  await app.close();
  await mongo.close();
  await globalThis.hearth?.close();
}
