"use client";

import { useEffect, useState, useRef } from "react";
import { flushSync } from "react-dom";
import {
  clearWorkspaceDrafts,
  useToast,
  type CalendarEvent,
  type LedgerEntry,
  type SettingsCalendarPrefs,
  type SettingsAccountingPrefs,
} from "@/components/ui";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "@/features/workspace/defaults";
import type { Snapshot } from "@/server/services/workspace";
import { accountingSchema, calendarSchema, type PreferencePatch } from "@/domain/preferences";
import { rememberAppearance } from "@/features/workspace/appearance";
import type { Mutation } from "@/server/db/schema";

class Rejected extends Error {}
class Conflict extends Rejected {}
class Unconfirmed extends Error {}
type Feedback = { silent?: boolean; onError?: (message: string) => void };

// A lost response can follow a committed write. Compare the submitted fields
// against the new version, ignoring JSON key order and omitted optionals.
function matches(actual: unknown, expected: unknown): boolean {
  if (actual === expected) return true;
  if (!actual || !expected || typeof actual !== "object" || typeof expected !== "object") return false;
  if (Array.isArray(expected) && (!Array.isArray(actual) || expected.length !== actual.length)) return false;
  return Object.entries(expected).every(([key, value]) =>
    matches((actual as Record<string, unknown>)[key], value),
  );
}

function applied(next: Snapshot, change: Mutation) {
  switch (change.type) {
    case "records":
      return next.recordVersion === change.version + 1 && matches(next.records, change.records)
        && matches(change.records, next.records);
    case "home":
      return next.homeVersion === change.version + 1 && matches(next.home, change.home);
    case "preferences":
      return matches(next.preferences, change.preferences);
    case "user":
      return next.version === change.version + 1
        && (!change.profile || matches(next.profile, change.profile))
        && (!change.details || matches(next.details, change.details))
        && (!change.preferences || matches(next.preferences, change.preferences));
    case "review":
      return !next.applications.some((row) => row.id === change.id)
        && next.members.some((row) => row.id === change.id) === change.approve;
    case "removeMember":
      return !next.members.some((row) => row.id === change.id);
    case "revoke":
      return !next.sessions.some((row) => change.id === "others" ? !row.current : row.id === change.id);
    default:
      // A matching e-mail or an active session cannot verify a password.
      return false;
  }
}

// Remove the old account and its navigation guard before changing documents.
// A stale draft must never keep a signed-out workspace visible.
const sessionEnded = new EventTarget();
export function leaveWorkspace(reason: "signout" | "switch" | "setup" = "signout") {
  clearWorkspaceDrafts();
  flushSync(() => sessionEnded.dispatchEvent(new Event("clear")));
  if (reason === "switch") window.location.reload();
  else window.location.replace(reason === "setup" ? "/setup" : "/login");
}

async function request(path: "workspace" | "session", options?: RequestInit) {
  const response = await fetch(`/api/${path}`, {
    cache: "no-store", ...options,
    signal: options?.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
  });
  if (response.status === 401) {
    leaveWorkspace();
    throw new Rejected("請重新登入。");
  }
  if (response.status === 403 && path === "workspace" && !options?.method) {
    leaveWorkspace("setup");
    throw new Rejected("請先完成帳號設定。");
  }
  const result = await response.json().catch(() => null);
  if (response.status === 409) throw new Conflict(result?.error || "資料已變更，請再次核對。");
  if (response.status >= 400 && response.status < 500)
    throw new Rejected(result?.error || "資料未儲存，請檢查輸入後重試。");
  if (!response.ok || (path === "workspace" && !result)) throw new Unconfirmed();
  return result;
}

// Keep quick changes ordered even when navigating between pages.
let writes = Promise.resolve();
// A continuous color drag previews every frame but writes only the latest swatch.
let pendingColors: Mutation | undefined;
function patch(id: string, change: Mutation) {
  const color =
    change.type === "preferences" &&
    !!change.preferences.colors &&
    Object.keys(change.preferences).length === 1;
  if (color) pendingColors = change;
  const job = writes.then(async () => {
    if (color) {
      if (pendingColors !== change) return;
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (pendingColors !== change) return;
      pendingColors = undefined;
    }
    try {
      const result = await request("workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-Hearth-User": id },
        body: JSON.stringify(change),
        keepalive: change.type !== "records",
      });
      if (!result.ok) throw new Unconfirmed();
      return true;
    } catch (error) {
      if (error instanceof Rejected) throw error;
      const next: Snapshot = await request("workspace");
      if (next.profile.id !== id) {
        leaveWorkspace("switch");
        throw new Rejected("登入帳號已切換。");
      }
      if (applied(next, change)) return true;
      if (change.type === "password" || change.type === "addMember") throw new Unconfirmed();
      throw new Rejected("伺服器尚未確認變更，請核對資料後再試。");
    }
  });
  writes = job.then(
    () => {},
    () => {},
  );
  return job;
}

async function load(signal: AbortSignal): Promise<Snapshot> {
  await writes;
  const data: Snapshot = await request("workspace", { signal });
  // Import only valid, account-specific preview preferences. Never upload records.
  const legacy: PreferencePatch = {};
  for (const key of ["accounting", "calendar"] as const) {
    if (data.preferences[key]) continue;
    try {
      const raw = localStorage.getItem(`hearth:preview:${data.profile.id}:${key}`);
      if (!raw) continue;
      if (key === "accounting") legacy.accounting = accountingSchema.parse(JSON.parse(raw));
      else legacy.calendar = calendarSchema.parse(JSON.parse(raw));
    } catch {
      /* Ignore unsupported browser data. */
    }
  }
  if (Object.keys(legacy).length && !signal.aborted) {
    await patch(data.profile.id, {
      type: "preferences", preferences: legacy,
      expected: { calendar: null, accounting: null },
    });
    Object.assign(data.preferences, legacy);
  }
  return data;
}

// Old browser records are imported only after the account owner confirms.
function browserRecords(id: string) {
  const prefix = `hearth:preview:${id}:`;
  const keys = ["events", "ledger:TWD", "ledger:HKD", "ledger:JPY", "ledger:USD"];
  return keys.flatMap((scope) => {
    const key = prefix + scope;
    const raw = localStorage.getItem(key);
    return raw && raw !== "[]" ? [{ scope, key, raw }] : [];
  });
}

export function useWorkspace(page: "overview" | "calendar" | "settings" | "system" = "overview") {
  const [data, setData] = useState<Snapshot>();
  const [error, setError] = useState(false);
  const busy = useRef(false);
  const [recordUnconfirmed, setRecordUnconfirmed] = useState(false);
  const [recordError, setRecordError] = useState<string>();
  const revisions = useRef(new Map<string, number>());
  const confirmed = useRef<Snapshot["preferences"] | undefined>(undefined);
  const { toast, notify } = useToast();
  useEffect(() => {
    const abort = new AbortController();
    const clear = () => {
      abort.abort();
      setData(undefined);
    };
    sessionEnded.addEventListener("clear", clear);
    load(abort.signal)
      .then((next) => {
        if (!abort.signal.aborted) {
          confirmed.current = next.preferences;
          setData(next);
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => {
      abort.abort();
      sessionEnded.removeEventListener("clear", clear);
    };
  }, []);
  // Undo callbacks can outlive the render that deleted the event.
  const latestData = useRef(data);
  useEffect(() => { latestData.current = data; }, [data]);
  const id = data?.profile.id;
  const sequence = useRef(0);

  const theme = data?.preferences.theme;
  const scale = data?.preferences.scale;
  useEffect(() => {
    if (theme && scale) rememberAppearance(theme, scale);
  }, [theme, scale]);
  useEffect(() => {
    if (!id) return;
    // Recheck sessions when a page is restored or another tab has changed accounts.
    const refresh = async () => {
      if (document.hidden || busy.current) return;
      try {
        const current = ++sequence.current;
        await writes;
        const latest: Snapshot = await request("workspace");
        if (latest.profile.id !== id) leaveWorkspace("switch");
        else if (current === sequence.current && !busy.current) {
          confirmed.current = latest.preferences;
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  profile: latest.profile,
                  ...(page === "settings" ? {
                    home: latest.home, homeVersion: latest.homeVersion,
                    details: latest.details, version: latest.version, googleLinked: latest.googleLinked,
                  } : {}),
                  records: latest.records,
                  recordVersion: latest.recordVersion,
                  applications: latest.applications,
                  members: latest.members,
                  preferences: latest.preferences,
                  sessions: latest.sessions,
                }
              : prev,
          );
        }
      } catch {
        // The request helper redirects expired sessions. Keep open drafts during a network outage.
      }
    };
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id, page]);
  const accounting: SettingsAccountingPrefs =
    data?.preferences.accounting ?? initialSettingsAccountingPrefs;
  const calendar: SettingsCalendarPrefs =
    data?.preferences.calendar ?? initialSettingsCalendarPrefs;
  const [legacy, setLegacy] = useState(false);
  useEffect(() => {
    if (id && page === "overview") {
      try {
        setLegacy(browserRecords(id).length > 0);
      } catch {
        /* Browser storage is optional. */
      }
    }
  }, [id, page]);
  if (!data) return { error };
  const snapshot = data;
  const { records, recordVersion } = data;
  const currency = accounting.currency;
  const events: CalendarEvent[] = records.events;
  const entries: LedgerEntry[] = records.ledger[currency] ?? [];
  const { profile, preferences, home, members } = data;
  function report(reason: unknown, options: Feedback) {
    const message = reason instanceof Rejected
      ? reason.message
      : "無法確認儲存結果，請恢復連線後先核對資料。";
    options.onError?.(message);
    if (!options.silent) notify(message, "danger");
    return false;
  }

  async function save(change: Mutation, options: Feedback = {}) {
    if (busy.current) return report(new Rejected("請等上一筆儲存完成後再試。"), options);
    sequence.current++;
    busy.current = true;
    if (change.type === "records") {
      setRecordError(undefined);
      setRecordUnconfirmed(false);
    }
    try {
      await patch(profile.id, change);
      // The API has committed a single versioned document. Do not turn an
      // unrelated refresh failure into a second attempt at the same write.
      if (change.type === "records" || change.type === "home" || change.type === "user") {
        const current = latestData.current ?? snapshot;
        const updated = change.type === "records"
          ? { records: change.records, recordVersion: change.version + 1 }
          : change.type === "home"
            ? { home: change.home, homeVersion: change.version + 1 }
            : {
                profile: change.profile ? { ...current.profile, ...change.profile } : current.profile,
                version: change.version + 1,
                details: current.details ? { ...current.details, ...change.details } : undefined,
                members: current.members.map((row) => row.id === profile.id && change.profile
                  ? { ...row, ...change.profile } : row),
              };
        latestData.current = { ...current, ...updated };
        setData((prev) => prev ? { ...prev, ...updated } : prev);
      } else {
        try {
          const next: Snapshot = await request("workspace");
          if (next.profile.id !== profile.id) {
            leaveWorkspace("switch");
            return false;
          }
          setData((prev) => (prev ? { ...next, preferences: prev.preferences } : prev));
        } catch {
          notify("變更已儲存。無法更新清單，請重新整理。", "warning");
        }
      }
      return true;
    } catch (error) {
      if (change.type === "records") setRecordUnconfirmed(!(error instanceof Rejected));
      if (page === "settings" && error instanceof Conflict) {
        try {
          const next: Snapshot = await request("workspace");
          if (next.profile.id !== profile.id) leaveWorkspace("switch");
          else setData((prev) => prev ? { ...next, preferences: prev.preferences } : prev);
        } catch {
          // Preserve the submitted draft and report the original conflict.
        }
      }
      return report(error, options);
    } finally {
      busy.current = false;
    }
  }

  async function savePrefs(changes: PreferencePatch, options: Feedback = {}) {
    const revision = ++sequence.current;
    const keys = Object.keys(changes) as (keyof PreferencePatch)[];
    for (const key of keys) revisions.current.set(key, revision);
    setData((prev) => prev ? { ...prev, preferences: { ...prev.preferences, ...changes } } : prev);
    try {
      const expected = changes.calendar || changes.accounting ? {
        ...(changes.calendar ? { calendar: preferences.calendar ?? null } : {}),
        ...(changes.accounting ? { accounting: preferences.accounting ?? null } : {}),
      } : undefined;
      const saved = await patch(profile.id, { type: "preferences", preferences: changes, expected });
      if (saved) confirmed.current = { ...(confirmed.current ?? preferences), ...changes };
      return true;
    } catch (error) {
      if (error instanceof Conflict) {
        try {
          const next: Snapshot = await request("workspace");
          if (next.profile.id !== profile.id) {
            leaveWorkspace("switch");
            return false;
          }
          const baseline = { ...(confirmed.current ?? preferences) };
          for (const key of ["calendar", "accounting"] as const) {
            if (revisions.current.get(key) === revision) Object.assign(baseline, { [key]: next.preferences[key] });
          }
          confirmed.current = baseline;
        } catch {
          // Leave the draft intact if the newer values cannot be read yet.
        }
      }
      // Restore only fields still owned by this request, never a newer preview.
      const active = keys.filter((key) => revisions.current.get(key) === revision);
      if (!active.length) return false;
      const baseline = confirmed.current ?? preferences;
      const undo = Object.fromEntries(active.map((key) => [key, baseline[key]]));
      setData((prev) => prev ? { ...prev, preferences: { ...prev.preferences, ...undo } } : prev);
      return report(error, options);
    }
  }
  const shell = {
    draftScope: `${profile.id}:${data.sessions.find((row) => row.current)?.id ?? ""}`,
    homeHref: "/welcome",
    user: profile,
    sidebarWidth: preferences.sidebarWidth,
    onSidebarWidthChange: (sidebarWidth: number) => savePrefs({ sidebarWidth }),
    theme: preferences.theme,
    mode: preferences.mode,
    scale: preferences.scale,
    language: preferences.language,
    onThemeChange: (theme: typeof preferences.theme) => savePrefs({ theme }),
    onModeChange: (mode: typeof preferences.mode) => savePrefs({ mode }),
    onLanguageChange: (language: typeof preferences.language) => savePrefs({ language }),
    onScaleChange: (scale: typeof preferences.scale) => savePrefs({ scale }),
    onLogout: async () => {
      try {
        await writes;
        await request("session", { method: "DELETE" });
        leaveWorkspace();
      } catch {
        notify("登出失敗，請再試一次。", "danger");
      }
    },
  };
  return {
    error,
    data,
    profile,
    preferences,
    home,
    members,
    entries,
    events,
    shell,
    toast,
    notify,
    save,
    savePrefs,
    calendar,
    accounting,
    legacy,
    async importLegacy() {
      try {
        const source = browserRecords(profile.id);
        const next = structuredClone(records);
        for (const { scope, raw } of source) {
          const currency = scope.slice(7) as keyof typeof next.ledger;
          if (scope !== "events") next.ledger[currency] ??= [];
          const list = scope === "events" ? next.events : (next.ledger[currency] ?? []);
          const ids = new Set(list.map((item) => item.id));
          for (const row of JSON.parse(raw)) {
            if (ids.has(row.id)) throw new Error("duplicate");
            ids.add(row.id);
            list.push(row);
          }
        }
        if (!(await save({ type: "records", records: next, version: recordVersion }))) return false;
        for (const { key, raw } of source)
          if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
        setLegacy(browserRecords(profile.id).length > 0);
        return true;
      } catch {
        notify("舊紀錄格式不符或有重複，已保留瀏覽器資料。", "danger");
        return false;
      }
    },
    saveEntries: (rows: LedgerEntry[]) =>
      save({
        type: "records",
        version: recordVersion,
        records: { ...records, ledger: { ...records.ledger, [currency]: rows } },
      }, { silent: true, onError: setRecordError }),
    recordError,
    recordUnconfirmed,
    saveEvents: (update: (events: CalendarEvent[]) => CalendarEvent[]) => {
      const current = latestData.current ?? data;
      return save({
        type: "records",
        version: current.recordVersion,
        records: { ...current.records, events: update(current.records.events) },
      }, { silent: true, onError: setRecordError });
    },
  };
}

export function useClock(timeZone?: string) {
  const [now, setNow] = useState<Date>();
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
    };
  }, []);
  if (!now) return null;
  const date = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return { date, time };
}
