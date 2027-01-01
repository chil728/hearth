import assert from "node:assert/strict";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

// No connections or application accounts. All fixtures live in a fresh private test folder.
const temp = mkdtempSync(join(tmpdir(), "hearth-backup-test-"));
process.env.HEARTH_DATA_DIR = temp;
const {
  configureBackups,
  createBackup,
  backupStatus,
  readBackup,
  dailySlot,
  nextSlot,
  BackupBusy,
} = await import("../../src/server/services/backups.mjs");
const realNow = Date.now;
const db = {
  collection(name) {
    assert.ok(["users", "households"].includes(name));
    return {
      findOne: async () => ({ _id: "home" }),
      find: () => ({
        toArray: async () => [{ active: true, role: "管理員", passwordHash: "test-only-marker" }],
      }),
    };
  },
};
try {
  configureBackups(temp);
  const before = new Date(2026, 11, 1, 2, 59);
  assert.equal(dailySlot(before).getDate(), 30);
  assert.equal(nextSlot(before).getHours(), 3);
  assert.equal(nextSlot(before).getDate(), 1);
  assert.equal(dailySlot(new Date(2026, 11, 1, 3)).getDate(), 1);
  const at = realNow();
  for (let i = 16; i >= 0; i--) {
    Date.now = () => at - i * 86400000;
    assert.equal(await createBackup(db, "daily"), true);
    await createBackup(db, "manual");
  }
  Date.now = realNow;
  const state = backupStatus();
  assert.equal(state.records.filter((row) => row.kind === "daily").length, 14);
  assert.equal(state.records.filter((row) => row.kind === "manual").length, 10);
  assert.equal(await createBackup(db, "daily"), false);
  const name = join(temp, `hearth-daily-${at}.hearth`);
  const archived = readFileSync(name);
  assert.ok(!archived.includes("test-only-marker"));
  assert.equal(readBackup(name).users.length, 1);
  archived[archived.length - 1] ^= 1;
  writeFileSync(name, archived);
  assert.throws(() => readBackup(name));
  assert.equal(backupStatus().records.filter((row) => !row.verified).length, 1);
  await assert.rejects(
    createBackup(
      {
        collection() {
          throw new Error("offline");
        },
      },
      "manual",
    ),
    /offline/,
  );
  assert.equal(backupStatus().records.length, 24);
  assert.ok(backupStatus().failure);
  const first = createBackup(db, "daily");
  await assert.rejects(createBackup(db, "manual"), BackupBusy);
  await first;
  assert.equal(backupStatus().records.filter((row) => row.verified).length, 24);
  assert.equal(backupStatus().failure, null);
  console.log(
    "Daily boundaries, catch-up, rotation, encryption, integrity, failure and locking passed.",
  );
} finally {
  Date.now = realNow;
  for (const file of readdirSync(temp)) unlinkSync(join(temp, file));
  rmdirSync(temp);
}
