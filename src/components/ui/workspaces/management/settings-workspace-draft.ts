import { useState } from "react";
import { useDraftStore } from "../../patterns/unsaved-changes";

// Settings are flat records. Include removed optional values, such as a reset avatar.
function differences<T extends object>(left: T, right: T) {
  const keys = Object.keys({ ...left, ...right }) as (keyof T)[];
  return keys.filter((key) => left[key] !== right[key]);
}

export function useSettingsDraft<T extends object>(source: T, sync: boolean, name: string) {
  const store = useDraftStore<{ saved: T; draft: T; conflicts: (keyof T)[] }>(`settings:${name}`);
  const [kept, setKept] = useState(() => store.read());
  const [resumed, setResumed] = useState(false);
  const [saved, setSaved] = useState(source);
  const [draft, setDraft] = useState(source);
  const [conflicts, setConflicts] = useState<(keyof T)[]>([]);

  // After a refresh, take remote changes only where the person hasn't also edited
  // the same value. Pause comparison during an optimistic or multi-scope write.
  const changed = sync ? differences(saved, source) : [];
  if (changed.length) {
    const merged = { ...draft };
    const pending = new Set(conflicts);
    for (const key of changed) {
      if (draft[key] === saved[key]) merged[key] = source[key];
      else if (draft[key] !== source[key]) pending.add(key);
      if (merged[key] === source[key]) pending.delete(key);
    }
    setConflicts([...pending]);
    setSaved(source);
    setDraft(merged);
  }

  function change(values: Partial<T>) {
    setDraft((current) => ({ ...current, ...values }));
    setConflicts((pending) => pending.filter((key) => !(key in values) || values[key] !== saved[key]));
  }

  function resume() {
    if (!kept || resumed) return;
    // Reuse the same three-way merge as a remote refresh.
    setSaved(kept.saved);
    setDraft(kept.draft);
    setConflicts(kept.conflicts);
    setResumed(true);
  }

  function clear() {
    store.clear();
    setKept(undefined);
    setResumed(false);
  }

  function keep() {
    if (!differences(draft, saved).length) {
      if (resumed) clear();
      return true;
    }
    const next = { saved, draft, conflicts };
    if (!store.save(next)) return false;
    setKept(next);
    return true;
  }

  function commit(confirmed: T = draft) {
    clear();
    setSaved(confirmed);
    setDraft((current) => {
      // Only replace the submitted values. The form stays editable while saving.
      const next = { ...confirmed };
      for (const key of differences(draft, current)) next[key] = current[key];
      return next;
    });
  }

  function resolve(useLatest: boolean) {
    if (useLatest && conflicts.length) {
      const next = { ...draft };
      for (const key of conflicts) next[key] = saved[key];
      setDraft(next);
    }
    setConflicts([]);
  }

  function discard() {
    setResumed(false);
    setDraft(saved);
    setConflicts([]);
  }

  return {
    saved,
    draft,
    change,
    commit,
    discard,
    resume,
    keep,
    clear,
    resumed,
    parked: !!kept,
    conflicts: conflicts.map((key) => ({ key, before: saved[key], after: draft[key] })),
    resolve,
    dirty: differences(draft, saved).length > 0,
  };
}
