import { readFileSync } from "node:fs";
import { MongoNetworkError } from "mongodb";
import { client, localPath } from "../src/server/local.mjs";

const { manager } = JSON.parse(readFileSync(localPath("mongo.json"), "utf8"));
const mongo = client("manager", manager);
try {
  const db = mongo.db("admin");
  // Give only the local database manager the cluster shutdown action.
  const role = "hearthShutdown";
  if (!(await db.command({ rolesInfo: role })).roles.length) {
    await db.command({
      createRole: role,
      roles: [],
      privileges: [{ resource: { cluster: true }, actions: ["shutdown"] }],
    });
  }
  await db.command({ grantRolesToUser: "manager", roles: [role] });
  try {
    await db.command({ shutdown: 1 });
  } catch (error) {
    // mongod closes the command socket during a clean shutdown.
    if (!(error instanceof MongoNetworkError)) throw error;
  }
} finally {
  await mongo.close();
}
