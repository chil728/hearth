import { isDeepStrictEqual } from "node:util";

const text = { bsonType: "string" };
const flag = { bsonType: "bool" };
const date = { bsonType: "date" };
const counter = { bsonType: ["int", "long"], minimum: 0 };
function document(properties, required = Object.keys(properties)) {
  return {
    bsonType: "object",
    additionalProperties: false,
    ...(required.length ? { required } : {}),
    properties,
  };
}
function board(ids) {
  return document({
    split: { ...counter, minimum: 20, maximum: 80 },
    tiles: {
      bsonType: "array",
      minItems: ids.length,
      maxItems: ids.length,
      uniqueItems: true,
      items: document({
        id: { enum: ids },
        lane: { enum: ["top", "left", "right", "bottom"] },
        width: { ...counter, minimum: 20, maximum: 100 },
        height: { oneOf: [{ enum: [0] }, { ...counter, minimum: 80, maximum: 1200 }] },
        hidden: flag,
      }),
    },
  });
}
const collections = {
  households: document({ _id: { enum: ["home"] }, name: text, timezone: text, version: counter }),
  users: document({
    _id: text,
    role: { enum: ["管理員", "成員"] },
    active: flag,
    pending: flag,
    records: document({events:{bsonType:"array"},ledger:{bsonType:"object"}}),
    recordVersion: counter,
    personalHome:document({_id:text,name:text,timezone:text,version:counter}),
    googleId: text,
    details: document({ username: text, age: counter, gender: text }),
    mustChangePassword: flag,
    version: counter,
    authVersion: counter,
    passwordHash: { bsonType: "string", pattern: "^[a-f0-9]{32}:[a-f0-9]{128}$" },
    profile: document({ email: text, name: text, phone: text, note: text, src: text }, [
      "email",
      "name",
      "phone",
      "note",
    ]),
    preferences: document(
      {
        theme: { enum: ["light", "dark", "system"] },
        mode: { enum: ["expanded", "icon", "hidden"] },
        scale: { enum: ["sm", "md", "lg"] },
        language: { enum: ["zh-Hant", "en"] },
        timeFormat: { enum: ["12h", "24h"] },
        period: { enum: ["7", "14", "30", "cycle"] },
        plot: { enum: ["bars", "line"] },
        view: { enum: ["week", "month", "day"] },
        calendarPanel: flag,
        sidebarWidth: { ...counter, minimum: 176, maximum: 360 },
        settingsWidth: { ...counter, minimum: 176, maximum: 320 },
        calendarWidth: { ...counter, minimum: 272, maximum: 440 },
        inspectorWidth: { ...counter, minimum: 324, maximum: 540 },
        overviewLayout: board([
          "balance",
          "trend",
          "records",
          "calendar",
          "agenda",
          "members",
          "categories",
        ]),
        systemLayout: board(["schedule", "history", "policy", "services", "database", "disk"]),
        colors: document(
          Object.fromEntries(
            ["general", "family", "outing", "chores", "anniversary"].map((id) => [
              id,
              { bsonType: "string", pattern: "^#[a-fA-F0-9]{6}$" },
            ]),
          ),
          [],
        ),
        hiddenCategories: {
          bsonType: "array",
          uniqueItems: true,
          items: { enum: ["general", "family", "outing", "chores", "anniversary"] },
        },
        calendar: document({
          weekStart: { enum: ["sun", "mon"] },
          showWeekends: flag,
          density: { enum: ["compact", "comfortable"] },
          startHour: { ...counter, maximum: 10 },
          endHour: { ...counter, minimum: 17, maximum: 23 },
          notificationChannel: { enum: ["in-app", "push", "email", "both"] },
          advanceMinutes: { ...counter, maximum: 60 },
          instantChangeAlert: flag,
          weeklyDigest: flag,
        }),
        accounting: document({
          currency: { enum: ["TWD", "USD", "JPY", "HKD"] },
          settlementDay: { ...counter, minimum: 1, maximum: 28 },
          monthlyBudget: { bsonType: "number", minimum: 0, maximum: 500000 },
          alertThreshold: { ...counter, minimum: 50, maximum: 100 },
          monthEndReminder: flag,
        }),
      },
      [],
    ),
  }, ["_id","role","profile","passwordHash","active","version","authVersion","preferences"]),
  sessions: document({
    _id: text,
    tokenHash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" },
    userId: text,
    authVersion: counter,
    device: text,
    createdAt: date,
    expiresAt: date,
  }),
  codes: document({ _id: text, proof: text, expiresAt: date, remaining: { bsonType: "int" } }),
  attempts: document({ _id: text, count: counter, expiresAt: date }),
};

export async function ensureCollections(db) {
  const existing = await db.listCollections().toArray();
  for (const [name, $jsonSchema] of Object.entries(collections)) {
    const validator = { $jsonSchema };
    const current = existing.find((row) => row.name === name);
    if (current) {
      // An unchanged collection needs no elevated collMod privilege.
      const { validator: active, validationLevel = "strict", validationAction = "error" } = current.options;
      if (validationLevel === "strict" && validationAction === "error" && isDeepStrictEqual(active, validator))
        continue;
      await db.command({
        collMod: name,
        validator,
        validationLevel: "strict",
        validationAction: "error",
      });
    } else {
      await db.createCollection(name, { validator });
    }
  }
}
