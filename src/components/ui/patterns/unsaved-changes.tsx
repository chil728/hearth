"use client";

import { createContext, type ReactNode, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ConfirmDialog } from "./actions";

type Action = () => void;
type Changes = {
  save?: () => boolean;
  discard?: Action;
  pending?: boolean;
  notice?: string;
};
type Guard = {
  scope?: string;
  register: (changes: Changes) => Action;
  leave: (action: Action, signingOut?: boolean) => void;
};
const Drafts = createContext<Guard | null>(null);
const prefix = "hearth:draft:v1:";

function hasWorkspaceDrafts(scope?: string) {
  try {
    return !!scope && Object.keys(sessionStorage).some((key) => key.startsWith(`${prefix}${scope}:`));
  } catch {
    return false;
  }
}

export function clearWorkspaceDrafts() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in a private window. Always finish sign-out.
  }
}

// Only an explicit save reaches session storage. Catalog examples stay in memory.
export function useDraftStore<T>(name: string, owner?: string) {
  const scope = useContext(Drafts)?.scope ?? owner;
  const [memory] = useState(() => new Map<string, T>());
  return useMemo(() => {
    const key = (id: string) => `${prefix}${scope}:${name}:${id}`;
    return {
      read(id = ""): T | undefined {
        if (!scope) return memory.get(key(id));
        try {
          const raw = sessionStorage.getItem(key(id));
          return raw ? JSON.parse(raw) : undefined;
        } catch {
          return undefined;
        }
      },
      save(value: T, id = "") {
        if (!scope) memory.set(key(id), value);
        else {
          try {
            sessionStorage.setItem(key(id), JSON.stringify(value));
          } catch {
            return false;
          }
        }
        return true;
      },
      clear(id = "") {
        if (!scope) memory.delete(key(id));
        else {
          try {
            sessionStorage.removeItem(key(id));
          } catch {
            // Removing a draft must not turn a successful write into a failure.
          }
        }
      },
    };
  }, [memory, name, scope]);
}

export function useExitPrompt(title: string, changes: Changes) {
  const [next, setNext] = useState<Action>();
  function finish(keep: boolean) {
    if (changes.pending) return false;
    if (keep && !changes.save?.()) return false;
    if (!keep) changes.discard?.();
    setNext(undefined);
    next?.();
    return true;
  }
  return {
    open: !!next,
    request: (action: Action) => setNext(() => action),
    dialog: (
      <ConfirmDialog
        title={title}
        message={changes.notice ?? (changes.save
          ? "草稿只保留在目前分頁，重新開啟時可繼續編輯。登出或關閉分頁後會清除。"
          : "離開後會捨棄未儲存的變更。")}
        confirmLabel="捨棄並離開"
        tone="warning"
        open={!!next && !changes.pending}
        onClose={() => setNext(undefined)}
        onSaveDraft={changes.save ? () => finish(true) : undefined}
        onConfirm={() => { finish(false); }}
      />
    ),
  };
}

// The bundled DOM types do not include the Navigation API yet.
type Traversal = Event & {
  navigationType: string;
  destination: { sameDocument: boolean; url: string; index: number };
};
type HistoryNavigation = EventTarget & { currentEntry: { index: number } | null };

export function useUnsavedChanges(dirty: boolean, changes: Changes = {}) {
  const guard = useContext(Drafts);
  useLayoutEffect(() => {
    if (dirty && guard) return guard.register(changes);
  }, [dirty, guard, changes]);
}

export function useGuardedNavigation() {
  const guard = useContext(Drafts);
  return guard?.leave ?? ((run: Action) => run());
}

export function DraftBoundary({ children, scope }: { children: ReactNode; scope?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const drafts = useRef(new Set<Changes>());
  const [signingOut, setSigningOut] = useState(false);
  const guard = useMemo<Guard>(() => ({
    scope,
    register(changes) {
      drafts.current.add(changes);
      return () => { drafts.current.delete(changes); };
    },
    leave(run, logout = false) {
      if (!drafts.current.size && !(logout && hasWorkspaceDrafts(scope))) return run();
      if ([...drafts.current].some((draft) => draft.pending)) return;
      setSigningOut(logout);
      setAction(() => run);
    },
  }), [scope]);
  const [action, setAction] = useState<Action>();
  useEffect(() => {
    const navigation = (window as Window & { navigation?: HistoryNavigation }).navigation;
    const current = new URL(location.href);
    current.search = params.toString();
    const state = history.state;
    let approved: string | undefined;
    function traverse(event: Event) {
      const { navigationType, destination } = event as Traversal;
      if (!drafts.current.size || navigationType !== "traverse" || !destination.sameDocument ||
          !event.cancelable || !navigation?.currentEntry || approved === destination.url) return;
      const url = new URL(destination.url);
      // Section changes share one settings draft and do not discard the page.
      if (url.pathname === current.pathname) return;
      const delta = destination.index - navigation.currentEntry.index;
      event.preventDefault();
      guard.leave(() => {
        approved = destination.url;
        history.go(delta);
      });
    }
    function traversed(event: PopStateEvent) {
      // A browser may disallow cancelling the traversal. Keep the mounted page
      // and restore its URL before the App Router processes the popstate.
      if (!drafts.current.size || location.pathname === current.pathname || approved === location.href) return;
      const target = location.pathname + location.search + location.hash;
      event.stopImmediatePropagation();
      history.pushState(state, "", current);
      guard.leave(() => router.replace(target));
    }
    function leaving(event: BeforeUnloadEvent) {
      if (!drafts.current.size) return;
      event.preventDefault();
      event.returnValue = true;
    }
    function navigating(event: MouseEvent) {
      if (!drafts.current.size || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      guard.leave(() => router.push(url.pathname + url.search + url.hash));
    }
    navigation?.addEventListener("navigate", traverse);
    window.addEventListener("popstate", traversed, true);
    window.addEventListener("beforeunload", leaving);
    document.addEventListener("click", navigating, true);
    return () => {
      navigation?.removeEventListener("navigate", traverse);
      window.removeEventListener("popstate", traversed, true);
      window.removeEventListener("beforeunload", leaving);
      document.removeEventListener("click", navigating, true);
    };
  }, [guard, router, params]);
  const current = [...drafts.current];
  const save = !signingOut && current.some((item) => item.save);
  function finish(keep: boolean) {
    const active = [...drafts.current];
    if (active.some((draft) => draft.pending)) return false;
    if (keep && !active.every((draft) => draft.save?.() ?? true)) return false;
    if (!keep) for (const draft of active) draft.discard?.();
    setAction(undefined);
    action?.();
    return true;
  }
  return (
    <Drafts.Provider value={guard}>
      {children}
      <ConfirmDialog
        open={!!action}
        title={signingOut ? "登出並清除草稿？" : "離開此頁？"}
        message={signingOut ? "登出會清除這個分頁的草稿和未儲存的變更。"
          : current.find((item) => item.notice)?.notice ??
            (save ? "草稿只保留在目前分頁。登出或關閉分頁後會清除。" : "離開後會捨棄未儲存的變更。")}
        confirmLabel={signingOut ? "捨棄並登出" : "捨棄並離開"}
        tone="warning"
        onClose={() => setAction(undefined)}
        onSaveDraft={save ? () => finish(true) : undefined}
        onConfirm={() => { finish(false); }}
      />
    </Drafts.Provider>
  );
}
