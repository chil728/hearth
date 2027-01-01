import { resolve } from "node:path";
import { client } from "../../src/server/db/mongo.mjs";
import {
  configureBackups,
  createBackup,
  readBackup,
  backupStatus,
} from "../../src/server/services/backups.mjs";

const [action = "manual", file, key] = process.argv.slice(2);
const mongo = client();
try {
  if (action === "init" && file) configureBackups(resolve(file));
  else if (action === "verify") {
    const state = backupStatus();
    if (!state.ready || !state.records.length || state.records.some((row) => !row.verified))
      throw new Error("Archive verification failed");
    console.log("Verified archives:", state.records.length);
  } else if (action === "restore" && file) {
    // Never overwrite user data. The destination must have just been provisioned.
    const snapshot = readBackup(resolve(file), key && resolve(key));
    const db = mongo.db();
    for (const name of ["users", "sessions", "attempts","codes"]) {
      if (await db.collection(name).findOne({}))
        throw new Error("Restore requires a fresh empty database");
    }
    const home = await db.collection("households").findOne({ _id: "home" });
    if (home?.version !== 0) throw new Error("Expected the provisioned default household");
    await db.collection("users").insertMany(snapshot.users);
    await db.collection("households").replaceOne({ _id: "home" }, snapshot.home);
    const restored = await db.collection("users").countDocuments();
    if (restored !== snapshot.users.length) throw new Error("Restore count mismatch");
    console.log("Restored household and", restored, "accounts. All sessions excluded.");
  } else if (action === "manual" || action === "daily") {
    const written = await createBackup(mongo.db(), action);
    console.log(
      written ? "Encrypted backup written and verified." : "Daily backup already exists.",
    );
  } else throw new Error("Expected manual, daily, verify, init or restore");
} catch (error) {
  console.error("Hearth backup:", error.name === "Error" ? error.message : error.name);
  process.exitCode = 1;
} finally {
  await mongo.close();
}
