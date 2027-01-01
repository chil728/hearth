import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadSiteEnv, localPath } from "../../src/server/config.mjs";
import { client, isAtlasClient } from "../../src/server/db/mongo.mjs";

// Parse configuration in a private fixture. Never connect to a database in these checks.
const dir = mkdtempSync(join(tmpdir(), "hearth-database-"));
process.env.HEARTH_DATA_DIR = dir;
process.env.HEARTH_MONGO_PORT = "27029";
const write = (name, value) => writeFileSync(localPath(name), value);
const uri = (value) => write("atlas.env", "MONGODB_URI=" + value + "\n");
const provider = (name) => write("database.json", JSON.stringify({ provider: name }));
const standard = "mongodb://a.example.mongodb.net,b.example.mongodb.net/hearth?tls=true";
const checkLocal = async () => {
  const mongo = client();
  assert.equal(isAtlasClient(mongo), false);
  assert.equal(mongo.options.hosts[0].host, "127.0.0.1");
  assert.equal(mongo.options.hosts[0].port, 27029);
  await mongo.close();
};

try {
  delete process.env.GOOGLE_CLIENT_ID;
  process.env.SMTP_PORT = "587";
  loadSiteEnv();
  assert.equal(process.env.GOOGLE_CLIENT_ID, undefined);
  write("site.env", "GOOGLE_CLIENT_ID=fixture\nSMTP_PORT=465\nHEARTH_DATA_DIR=other\n");
  loadSiteEnv();
  assert.equal(process.env.GOOGLE_CLIENT_ID, "fixture");
  assert.equal(process.env.SMTP_PORT, "587");
  assert.equal(process.env.HEARTH_DATA_DIR, dir);
  process.env.MONGODB_URI = standard;
  write("mongo.json", JSON.stringify({ app: "fixture" }));
  await checkLocal();
  provider("atlas");
  assert.throws(client, { code: "ENOENT" });
  for (const invalid of [
    "",
    "mongodb://127.0.0.1/hearth?tls=true",
    "mongodb://a.example.mongodb.net/hearth",
    standard.replace("/hearth", "/other"),
    standard + "&tlsAllowInvalidCertificates=true",
    standard + "&tlsAllowInvalidHostnames=true",
    standard + "&tlsInsecure=true",
  ]) {
    uri(invalid);
    assert.throws(client);
  }
  for (const valid of [standard, "mongodb+srv://a.example.mongodb.net/hearth"]) {
    uri(valid);
    const mongo = client();
    assert.ok(isAtlasClient(mongo));
    assert.equal(mongo.db().databaseName, "hearth");
    assert.ok(mongo.options.tls);
    await mongo.close();
  }
  provider("unknown");
  assert.throws(client, /Invalid database provider/);
  provider("local");
  await checkLocal();
  unlinkSync(localPath("database.json"));
  assert.throws(client, { code: "ENOENT" });
  console.log("Site settings, Atlas routing, TLS, failure cases and local isolation passed.");
} finally {
  for (const file of ["site.env", "database.json", "atlas.env", "mongo.json"]) {
    try {
      unlinkSync(join(dir, file));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  rmdirSync(dir);
}
