import { randomBytes, randomUUID } from "node:crypto";
import { writeFileSync, unlinkSync } from "node:fs";
import { localPath } from "../../src/server/config.mjs";
import { client } from "../../src/server/db/mongo.mjs";
import { hashPassword } from "../../src/server/auth/password.mjs";

import { z } from "zod";

const email = process.argv[2]?.trim().toLowerCase();
if (!z.email().max(254).safeParse(email).success) {
  throw new Error("npm run admin -- name@example.com [--reset]");
}
const mongo = client();
try {
  const users = mongo.db().collection("users");
  const reset = process.argv.includes("--reset");
  const admin = await users.findOne({ role: "管理員" });
  if (reset ? admin?.profile.email !== email : admin) {
    throw new Error(
      "Check the administrator email. Use --reset only for an existing administrator.",
    );
  }
  const password = `H1-${randomBytes(18).toString("base64url")}`;
  const passwordHash = await hashPassword(password);
  const path = localPath("first-login-" + randomUUID() + ".txt");
  writeFileSync(path, password + "\n", { flag: "wx", mode: 0o600 });
  try {
    if (reset) {
      const result = await users.updateOne(
        { _id: admin._id, passwordHash: admin.passwordHash },
        { $set: { passwordHash, mustChangePassword: true }, $inc: { authVersion: 1 } },
      );
      if (!result.matchedCount) throw new Error("Account changed, retry");
    } else {
      await users.insertOne({
        _id: "admin",
        role: "管理員",
        profile: { email, name: email.split("@")[0].slice(0, 100), phone: "", note: "" },
        passwordHash,
        mustChangePassword: true,
        authVersion: 0,
        active: true,
        preferences: {},
        version: 0,
      });
    }
  } catch (error) {
    unlinkSync(path);
    throw error;
  }
  console.log("Change the password in Settings, then delete this file:", path);
} finally {
  await mongo.close();
}
