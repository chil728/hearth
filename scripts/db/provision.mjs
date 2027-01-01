import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { localPath } from "../../src/server/config.mjs";
import { client, localClient, usesAtlas } from "../../src/server/db/mongo.mjs";

import { ensureCollections } from "./collections.mjs";

const file = localPath("mongo.json");
const atlas = usesAtlas();
const schema = process.argv.includes("--schema");
const provision = process.argv.includes("--provision");
const secret = () => randomBytes(32).toString("hex");
if (provision) {
  if (atlas) throw new Error("Local provisioning is disabled in Atlas mode");
  if (!existsSync(file)) {
    writeFileSync(file, JSON.stringify({ manager: secret(), app: secret() }), {
      flag: "wx",
      mode: 0o600,
    });
  }
  const { manager } = JSON.parse(readFileSync(file, "utf8"));
  const bootstrap = localClient("");
  try {
    await bootstrap.db("admin").command({
      createUser: "manager",
      pwd: manager,
      roles: ["userAdminAnyDatabase"],
    });
  } catch (err) {
    if (err.code !== 13) throw err;
  } finally {
    await bootstrap.close();
  }
}
if (!atlas && (provision || schema)) {
  const { manager, app } = JSON.parse(readFileSync(file, "utf8"));
  const admin = localClient("manager", manager);
  try {
    const db = admin.db();
    await admin
      .db("admin")
      .command({ grantRolesToUser: "manager", roles: [{ role: "dbAdmin", db: "hearth" }] });
    await ensureCollections(db);
    if (!(await db.command({ usersInfo: "hearth" })).users.length) {
      await db.command({ createUser: "hearth", pwd: app, roles: ["readWrite"] });
    }
  } finally {
    await admin.close();
  }
}
const mongo = client();
try {
  const db = mongo.db();
  if (atlas && schema) await ensureCollections(db);
  await db.collection("users").createIndex({ "profile.email": 1 }, { unique: true });
  for (const key of ["details.username", "googleId"]) {
    await db.collection("users").createIndex({ [key]: 1 }, { unique: true, sparse: true });
  }
  await db.collection("sessions").createIndex({ userId: 1 });
  await db.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true });
  for (const name of ["sessions", "attempts", "codes"]) {
    await db.collection(name).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
  }

  await db.collection("households").updateOne(
    { _id: "home" },
    {
      $setOnInsert: { name: "預設空間", timezone: "Asia/Taipei", version: 0 },
    },
    { upsert: true },
  );
  const location = atlas ? "Atlas" : "127.0.0.1:" + (process.env.HEARTH_MONGO_PORT || 27018);
  console.log("Hearth MongoDB ready on " + location);
} finally {
  await mongo.close();
}
