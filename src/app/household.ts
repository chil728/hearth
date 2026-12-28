"use client";

import { useEffect, useState, useRef } from "react";
import {
  useToast,
  type CalendarEvent,
  type LedgerEntry,
  type SettingsCalendarPrefs,
  type SettingsAccountingPrefs,
} from "@/components/ui";
import { initialSettingsAccountingPrefs, initialSettingsCalendarPrefs } from "./settings/data";
import type { Snapshot } from "@/server/household";
import { accountingSchema, calendarSchema, type PreferencePatch } from "@/preferences";
import { rememberAppearance } from "./appearance";
import type { Mutation } from "@/server/schema";

async function request(path: string, options?: RequestInit) {
  const response = await fetch(`/api/${path}`, { cache: "no-store", ...options });
  if (response.status === 401) {
    window.location.replace("/login");
    throw new Error("請重新登入。");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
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
    return request("household", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", "X-Hearth-User": id },
      body: JSON.stringify(change),
      keepalive: true,
    });
  });
  writes = job.then(
    () => {},
    () => {},
  );
  return job;
}

async function load(signal: AbortSignal): Promise<Snapshot> {
  await writes;
  const data: Snapshot = await request("household", { signal });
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
    await patch(data.profile.id, { type: "preferences", preferences: legacy });
    Object.assign(data.preferences, legacy);
  }
  return data;
}

const emptyEvents: CalendarEvent[] = [];
const emptyLedger: LedgerEntry[] = [];

// Keep preview data in the browser until the ledger and calendar models are decided.
function usePreview<T>(userId: string | undefined, scope: string, initial: T) {
  const key = userId ? `hearth:preview:${userId}:${scope}` : "";
  const [stored, setStored] = useState({ key: "", value: initial });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!key) return;
    function read() {
      try {
        const raw = localStorage.getItem(key);
        setStored({ key, value: raw === null ? initial : JSON.parse(raw) });
      } catch {
        setFailed(true);
      }
    }
    function refresh(event: StorageEvent) {
      if (event.key === key || event.key === null) read();
    }
    read();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [key, initial]);
  function save(action: T | ((prev: T) => T)) {
    if (!key || key !== stored.key) return false;
    const value = typeof action === "function" ? (action as (prev: T) => T)(stored.value) : action;
    try {
      localStorage.setItem(key, JSON.stringify(value));
      setStored({ key, value });
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }
  return {
    value: stored.key === key ? stored.value : initial,
    save,
    failed,
    ready: stored.key === key,
  };
}

export function useHousehold(page: "overview" | "calendar" | "settings" | "system" = "overview") {
  const [data, setData] = useState<Snapshot>();
  const [error, setError] = useState(false);
  const busy = useRef(false);
  const confirmed = useRef<Snapshot["preferences"] | undefined>(undefined);
  const { toast, notify } = useToast();
  useEffect(() => {
    const abort = new AbortController();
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
    return () => abort.abort();
  }, []);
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
        const current = sequence.current;
        await writes;
        const latest: Snapshot = await request("household");
        if (latest.profile.id !== id) window.location.reload();
        else if (current === sequence.current && !busy.current) {
          confirmed.current = latest.preferences;
          setData((prev) =>
            prev ? { ...prev, preferences: latest.preferences, sessions: latest.sessions } : prev,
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
  }, [id]);
  const accounting: SettingsAccountingPrefs =
    data?.preferences.accounting ?? initialSettingsAccountingPrefs;
  const calendar: SettingsCalendarPrefs =
    data?.preferences.calendar ?? initialSettingsCalendarPrefs;
  const events = usePreview(
    page === "settings" || page === "system" ? undefined : id,
    "events",
    emptyEvents,
  );
  const entries = usePreview(
    page === "overview" ? id : undefined,
    `ledger:${accounting.currency}`,
    emptyLedger,
  );
  const previews = [events, entries];
  if (!data || previews.some((item) => !item.ready))
    return { error: error || previews.some((item) => item.failed) };

  const { profile, preferences, home, members } = data;
  async function save(change: Mutation) {
    if (busy.current) {
      notify("正在儲存上一筆變更，請稍後再試。", "info");
      return false;
    }
    busy.current = true;
    try {
      await patch(profile.id, change);
      await writes;
      const next: Snapshot = await request("household");
      if (next.profile.id !== profile.id) {
        window.location.reload();
        return false;
      }
      setData((prev) => (prev ? { ...next, preferences: prev.preferences } : next));
      return true;
    } catch (err) {
      notify(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "無法確認是否已儲存，請重新整理後檢查。",
        "danger",
      );
      return false;
    } finally {
      busy.current = false;
    }
  }
  async function savePrefs(changes: PreferencePatch) {
    sequence.current++;
    setData((prev) =>
      prev ? { ...prev, preferences: { ...prev.preferences, ...changes } } : prev,
    );
    try {
      const saved = await patch(profile.id, { type: "preferences", preferences: changes });
      if (saved) confirmed.current = { ...(confirmed.current ?? preferences), ...changes };
      return true;
    } catch {
      notify("偏好未能儲存，請檢查連線後重試。", "danger");
      const recovery = sequence.current;
      await writes;
      try {
        const server: Snapshot = await request("household");
        if (server.profile.id === profile.id && recovery === sequence.current) {
          confirmed.current = server.preferences;
          setData((prev) => (prev ? { ...prev, preferences: server.preferences } : prev));
        }
      } catch {
        if (recovery === sequence.current)
          setData((prev) =>
            prev ? { ...prev, preferences: confirmed.current ?? preferences } : prev,
          );
      }
      return false;
    }
  }
  const shell = {
    user: profile,
    spaceName: home.name,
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
        window.location.replace("/login");
      } catch {
        notify("登出失敗，請再試一次。", "danger");
      }
    },
  };
  return {
    error: error || previews.some((item) => item.failed),
    data,
    profile,
    preferences,
    home,
    members,
    entries: entries.value,
    events: events.value,
    shell,
    toast,
    save,
    savePrefs,
    calendar,
    accounting,
    saveEntries: entries.save,
    saveEvents: events.save,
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
