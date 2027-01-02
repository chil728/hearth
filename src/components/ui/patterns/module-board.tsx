"use client";

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type BoardLayout,
  type BoardModules,
  type BoardTile,
  type Lane,
  initialBoard,
  lanes,
} from "@/domain/boards";
import { useDraftStore, useExitPrompt, useUnsavedChanges } from "./unsaved-changes";
import { FormActions } from "./actions";
import { Button, Icon, IconButton } from "../primitives/base";
import { DropdownMenu } from "../composites/forms/pickers";
import { ResizeHandle } from "../composites/layout/resize";
import styles from "./module-board.module.css";

const positions = { top: "頂部通欄", left: "左欄", right: "右欄", bottom: "底部通欄" };
type Drop = { lane: Lane; before?: string };

function scrollParent(node: HTMLElement | null) {
  let parent = node?.parentElement;
  while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY))
    parent = parent.parentElement;
  return parent;
}

function move(layout: BoardLayout, from: string, to: Drop) {
  const source = layout.tiles.find((t) => t.id === from);
  if (!source || to.before === from) return layout;
  const rest = layout.tiles.filter((t) => t !== source);
  const index = rest.findIndex((t) => t.id === to.before);
  rest.splice(index < 0 ? rest.length : index, 0, { ...source, lane: to.lane });
  return { ...layout, tiles: rest };
}

export function useBoardEditor(
  modules: BoardModules,
  saved?: BoardLayout,
  onSave?: (layout: BoardLayout) => Promise<boolean>,
  draftScope?: string,
) {
  const [local, setLocal] = useState(() => initialBoard(modules));
  const [draft, setDraft] = useState<BoardLayout | null>(null);
  const [saving, setSaving] = useState(false);
  const [previous, setPrevious] = useState<BoardLayout[]>([]);
  const anchor = useRef<HTMLDivElement>(null);
  const layout = draft ?? saved ?? local;
  const editing = draft !== null;
  const store = useDraftStore<{ draft: BoardLayout; original: BoardLayout }>(
    `layout:${Object.keys(modules).join(",")}`, draftScope,
  );
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved ?? local);
  const changes = {
    pending: saving,
    save: () => !!draft && store.save({ draft, original: saved ?? local }),
    discard: () => store.clear(),
  };
  const exit = useExitPrompt("離開版面編輯？", changes);
  function begin() {
    const kept = store.read();
    if (kept && JSON.stringify(kept.original) === JSON.stringify(layout)) {
      setPrevious([layout]);
      setDraft(kept.draft);
    } else setDraft(layout);
  }
  const change = (next: BoardLayout) => {
    if (!draft || saving || next === draft) return;
    setPrevious((history) => [...history.slice(-29), draft]);
    setDraft(next);
  };
  function close() {
    setPrevious([]);
    setDraft(null);
    requestAnimationFrame(() => {
      const buttons = anchor.current?.querySelectorAll("button") ?? [];
      Array.from(buttons).find((button) => button.getClientRects().length)?.focus();
    });
  }
  function requestClose() {
    if (saving) return;
    if (dirty) exit.request(close);
    else {
      store.clear();
      close();
    }
  }
  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    try {
      if (onSave && !(await onSave(draft))) return;
      store.clear();
      setLocal(draft);
      close();
    } finally {
      setSaving(false);
    }
  }
  const actions = (
    <div ref={anchor} className={styles.actions}>
      {editing ? (
        <FormActions
          size="sm"
          pending={saving}
          onCancel={requestClose}
          onConfirm={save}
          submitLabel="儲存版面"
        />
      ) : (
        <>
          <div className={styles.editLabel}>
            <Button variant="ghost" icon="space-dashboard-outline" size="sm" onClick={begin}>
              編輯版面
            </Button>
          </div>
          <div className={styles.editIcon}>
            <IconButton icon="space-dashboard-outline" label="編輯版面" onClick={begin} />
          </div>
        </>
      )}
    </div>
  );
  return {
    modules,
    layout,
    editing,
    actions,
    exitDialog: exit.dialog,
    requestClose,
    dirty,
    changes,
    change,
    saving,
    undo: previous.length
      ? () => {
          setDraft(previous[previous.length - 1]);
          setPrevious(previous.slice(0, -1));
        }
      : undefined,
  };
}

export type BoardEditor = ReturnType<typeof useBoardEditor>;
type BoardProps = {
  modules: BoardModules;
  editor?: BoardEditor;
  content: Record<string, ReactNode>;
  footer?: ReactNode;
};
type Drag = {
  id: string;
  startX: number;
  startY: number;
  pointer: number;
  active: boolean;
  target?: Drop;
};

function BoardItem({
  tile,
  title,
  children,
  editing,
  selected,
  dragged,
  before,
  last,
  first,
  only,
  wide,
  onAction,
  onStart,
  onMove,
  onEnd,
  onPick,
  onCancel,
}: {
  tile: BoardTile;
  title: string;
  children: ReactNode;
  editing: boolean;
  selected: boolean;
  dragged: boolean;
  before: boolean;
  last: boolean;
  first: boolean;
  only: boolean;
  wide: boolean;
  onAction: (action: string, height?: number) => void;
  onStart: (event: PointerEvent<HTMLButtonElement>) => void;
  onMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onEnd: (event: PointerEvent<HTMLButtonElement>) => void;
  onPick: () => void;
  onCancel: () => void;
}) {
  const content = useRef<HTMLDivElement>(null);
  const [auto, setAuto] = useState(80);
  const [laneWidth, setLaneWidth] = useState(0);
  const [sizing, setSizing] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  useLayoutEffect(() => {
    const node = content.current;
    if (!node || !editing) return;
    const lane = node.parentElement?.parentElement;
    const sync = () => {
      setAuto(Math.round(node.getBoundingClientRect().height));
      setLaneWidth(lane?.clientWidth ?? 0);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    if (lane) observer.observe(lane);
    sync();
    return () => observer.disconnect();
  }, [editing]);
  const height = wide ? preview ?? tile.height : 0;
  const name = positions[tile.lane];
  const minWidth = wide ? Math.max(20, Math.min(100, Math.ceil(31200 / (laneWidth + 24)))) : 100;
  const width = wide ? sizing ?? tile.width : 100;
  return (
    <div
      className={styles.tile}
      data-tile={tile.id}
      style={{ "--tile-width": width } as CSSProperties}
      data-before={before || undefined}
      data-selected={selected || dragged || undefined}
    >
      {editing && (
        <div className={styles.tools}>
          <button
            type="button"
            data-grip={tile.id}
            className={styles.grip}
            aria-label={`移動${title}`}
            aria-pressed={selected}
            aria-description="按方向鍵移動，或選擇兩個模組交換位置。"
            onPointerDown={onStart}
            onPointerMove={onMove}
            onPointerUp={onEnd}
            onPointerCancel={onCancel}
            onLostPointerCapture={(event) => {
              if (event.buttons) onCancel();
            }}
            onClick={onPick}
            onKeyDown={(event) => {
              if (event.key === "Escape" && (selected || dragged)) {
                event.preventDefault();
                onCancel();
              }
              const direction = {
                ArrowUp: "up",
                ArrowDown: "down",
                ArrowLeft: "left",
                ArrowRight: "right",
              }[event.key];
              if (direction && (wide || direction === "up" || direction === "down")) {
                event.preventDefault();
                onAction(direction);
              }
            }}
          >
            <Icon name="unfold-more" />
            <span>{title}</span>
          </button>
          <DropdownMenu
            size="sm"
            label={wide ? name : "排序"}
            ariaLabel={wide ? `${title}位置和大小` : `${title}排序`}
            items={[
              { value: "up", label: "上移", icon: "arrow-upward", disabled: first },
              { value: "down", label: "下移", icon: "arrow-downward", disabled: last },
              ...(wide ? [
              ...lanes.map((lane) => ({
                value: lane,
                label: positions[lane],
                disabled: tile.lane === lane,
              })),
              { value: "wide", label: "填滿欄寬", disabled: tile.width === 100 },
              ...(minWidth <= 50
                ? [{ value: "half", label: "半欄寬", disabled: tile.width === 50 }]
                : []),
              { value: "auto", label: "自動高度", disabled: !tile.height },
              ] : []),
              { value: "hide", label: "隱藏模組", icon: "visibility-off-outline", disabled: only },
            ]}
            onAction={onAction}
          />
          <IconButton
            icon="visibility-off-outline"
            label={`隱藏${title}`}
            size="sm"
            disabled={only}
            onClick={() => onAction("hide")}
          />
        </div>
      )}
      <div
        ref={content}
        className={styles.content}
        inert={editing}
        data-sized={!!height || undefined}
        style={height ? ({ height, "--module-height": `${height}px` } as CSSProperties) : undefined}
      >
        {children || <span className={styles.missing}>有資料後會顯示圖表。</span>}
      </div>
      {editing && minWidth < 100 && (
        <ResizeHandle
          edge="tile"
          label={`${title}寬度`}
          min={minWidth}
          max={100}
          value={Math.max(minWidth, width)}
          reset={100}
          onPreview={setSizing}
          onCommit={(next) => onAction("width", next)}
        />
      )}
      {editing && wide && (
        <ResizeHandle
          edge="bottom"
          label={`${title}高度`}
          value={height || auto}
          min={80}
          max={1200}
          reset={0}
          onPreview={setPreview}
          onCommit={(next) => onAction("height", next)}
        />
      )}
    </div>
  );
}

export function ModuleBoard({ modules, editor: external, content, footer }: BoardProps) {
  const local = useBoardEditor(modules);
  const editor = external ?? local;
  const embedded = !external;
  const { layout, editing, change } = editor;
  useUnsavedChanges(!embedded && (editor.dirty || editor.saving), editor.changes);
  const root = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  const suppressClick = useRef(false);
  const [dragged, setDragged] = useState("");
  const [selected, select] = useState("");
  const [target, setTarget] = useState<Drop>();
  const [message, announce] = useState("");
  const [preview, setPreview] = useState<number | null>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (editing) {
      tools.current?.focus({ preventScroll: true });
      const pane = scrollParent(root.current);
      if (pane && !embedded) pane.scrollTop = 0;
    }
    select("");
    announce("");
    setTarget(undefined);
    setDragged("");
    setPreview(null);
    return () => {
      cancelAnimationFrame(frame.current);
      drag.current = null;
    };
  }, [editing, embedded]);
  const bounds = Math.max(20, Math.min(50, Math.ceil(31200 / Math.max(1, width - 64))));
  const split = Math.max(bounds, Math.min(100 - bounds, preview ?? layout.split));
  const visible = layout.tiles.filter(
    (tile) => Object.hasOwn(modules, tile.id) && !tile.hidden && (editing || !!content[tile.id]),
  );
  const byLane = (lane: Lane) => visible.filter((tile) => tile.lane === lane);
  const narrow = width < 720;
  const ordered = lanes.flatMap(byLane);
  const columns = !!(byLane("left").length && byLane("right").length);
  const focus = (id: string) =>
    requestAnimationFrame(() => {
      const grip = Array.from(
        root.current?.querySelectorAll<HTMLButtonElement>("[data-grip]") ?? [],
      ).find((item) => item.dataset.grip === id);
      (grip ?? tools.current)?.focus({ preventScroll: true });
      grip?.scrollIntoView({ block: "nearest" });
    });
  function update(id: string, values: Partial<BoardTile>) {
    change({
      ...layout,
      tiles: layout.tiles.map((tile) => (tile.id === id ? { ...tile, ...values } : tile)),
    });
  }
  function relocate(id: string, drop: Drop) {
    if (narrow) {
      // Preserve column membership counts and the hidden tiles on desktop.
      const ids = ordered.map((item) => item.id);
      const dest = drop.before ? ids.indexOf(drop.before) : ids.lastIndexOf(byLane(drop.lane).at(-1)?.id ?? "") + 1;
      const index = ids.indexOf(id);
      if (dest < 0 || index < 0 || dest === index || dest === index + 1) return;
      ids.splice(index, 1);
      ids.splice(dest > index ? dest - 1 : dest, 0, id);
      const slots = new Map(ordered.map((item, i) => [item.id, ids[i]]));
      change({ ...layout, tiles: layout.tiles.map((item) => ({ ...item, id: slots.get(item.id) ?? item.id })) });
      announce(`${modules[id].title}移至第 ${ids.indexOf(id) + 1} 個`);
      focus(id);
      return;
    }
    change(move(layout, id, drop));
    announce(`${modules[id].title}已移至${positions[drop.lane]}`);
    focus(id);
  }
  function act(tile: BoardTile, action: string, size = 0) {
    select("");
    const { id, lane } = tile;
    if (action === "height" || action === "auto") return update(id, { height: size });
    if (action === "width" || action === "wide" || action === "half")
      return update(id, { width: action === "half" ? 50 : action === "wide" ? 100 : size });
    if (action === "hide") {
      if (visible.length < 2) return;
      update(id, { hidden: true });
      announce(`已隱藏${modules[id].title}`);
      focus(visible.find((item) => item !== tile)?.id ?? "");
      return;
    }
    if (action === "up" || action === "down") {
      const list = narrow ? ordered : byLane(lane);
      const index = list.indexOf(tile);
      if (action === "up" && index > 0) relocate(id, { lane, before: list[index - 1].id });
      if (action === "down" && index < list.length - 1)
        relocate(id, { lane: list[index + 1].lane, before: list[index + 2]?.id });
    } else if (lanes.includes(action as Lane) && action !== lane) {
      relocate(id, { lane: action as Lane });
    }
  }

  function pick(tile: BoardTile) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const other = visible.find((item) => item.id === selected);
    if (!other || other === tile) {
      select(other ? "" : tile.id);
      return;
    }
    const tiles = layout.tiles.map((item) =>
      item === tile
        ? { ...other, lane: tile.lane }
        : item === other
          ? { ...tile, lane: other.lane }
          : item,
    );
    change({ ...layout, tiles });
    select("");
    announce(`已交換${modules[tile.id].title}與${modules[other.id].title}`);
    focus(other.id);
  }
  function cancel() {
    if (!drag.current) return;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    setDragged("");
    setTarget(undefined);
  }
  function start(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      id,
      startX: event.clientX,
      startY: event.clientY,
      pointer: event.pointerId,
      active: false,
    };
  }
  function track(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    if (!current.active && Math.hypot(x - current.startX, y - current.startY) < 5) return;
    current.active = true;
    suppressClick.current = true;
    setDragged(current.id);
    select("");
    cancelAnimationFrame(frame.current);
    const board = root.current;
    if (!board) return;
    const scroll = scrollParent(board);
    const scroller = scroll ?? document.documentElement;
    function point() {
      if (!board || drag.current !== current || !current) return;
      if (ghost.current) ghost.current.style.transform = `translate3d(${x + 10}px,${y + 12}px,0)`;
      const region = [...board.querySelectorAll<HTMLElement>("[data-lane]")].find((el) => {
        const r = el.getBoundingClientRect();
        return x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8;
      });
      const before =
        region &&
        [...region.querySelectorAll<HTMLElement>("[data-tile]")].find((el) => {
          const r = el.getBoundingClientRect();
          if (el.dataset.tile === current.id || y >= r.bottom) return false;
          if (y < r.top || x < r.left) return true;
          return x <= r.right && y < r.top + r.height / 2;
        });
      current.target = region
        ? { lane: region.dataset.lane as Lane, before: before?.dataset.tile }
        : undefined;
      setTarget(current.target);
      const rect = scroll?.getBoundingClientRect();
      const dy = y < (rect?.top ?? 0) + 80 ? -14 : y > (rect?.bottom ?? innerHeight) - 48 ? 14 : 0;
      if (dy) {
        const last = scroller.scrollTop;
        scroller.scrollTop += dy;
        if (scroller.scrollTop !== last) frame.current = requestAnimationFrame(point);
      }
    }
    point();
  }
  function end(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    if (current.active && current.target) relocate(current.id, current.target);
    cancel();
  }
  function lane(name: Lane) {
    const items = byLane(name);
    if (!items.length && (narrow || !editing || name === "top" || name === "bottom")) return null;
    return (
      <div
        className={styles.lane}
        data-lane={name}
        data-end={(target?.lane === name && !target.before) || undefined}
      >
        {items.map((tile, index) => (
          <BoardItem
            key={tile.id}
            tile={tile}
            title={modules[tile.id].title}
            editing={editing}
            selected={selected === tile.id}
            dragged={dragged === tile.id}
            before={target?.before === tile.id}
            wide={width >= 720}
            first={narrow ? ordered[0] === tile : !index}
            last={narrow ? ordered.at(-1) === tile : index === items.length - 1}
            only={visible.length === 1}
            onAction={(action, height) => act(tile, action, height)}
            onStart={(event) => start(event, tile.id)}
            onMove={track}
            onEnd={end}
            onCancel={() => {
              select("");
              cancel();
            }}
            onPick={() => pick(tile)}
          >
            {content[tile.id]}
          </BoardItem>
        ))}
        {!items.length && <div className={styles.drop}>拖到這裡放入{positions[name]}</div>}
      </div>
    );
  }
  const cancelEditing = useEffectEvent((event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || selected || drag.current ||
        !(event.target instanceof Node) || !root.current?.contains(event.target)) return;
    editor.requestClose();
  });
  useEffect(() => {
    if (!editing) return;
    document.addEventListener("keydown", cancelEditing);
    return () => document.removeEventListener("keydown", cancelEditing);
  }, [editing]);
  return (
    <div ref={root} className={styles.board} data-editing={editing || undefined}>
      {editor.exitDialog}
      {!external && <div className={styles.local}>{editor.actions}</div>}
      {editing && (
        <div className={styles.bar} tabIndex={-1} ref={tools}>
          <span className={styles.hint}>
            {selected
              ? `已選「${modules[selected].title}」，點另一個標題交換位置`
              : narrow ? "拖曳或用上下鍵排序。" : "拖曳標題移動，拉動邊緣調整大小。"}
          </span>
          <div className={styles.actions}>
            <DropdownMenu
              label="模組"
              size="sm"
              items={layout.tiles.map((tile) => ({
                value: tile.id,
                label: modules[tile.id].title,
                icon: tile.hidden ? "add" : "check",
                disabled: !tile.hidden && visible.length === 1,
              }))}
              onAction={(id) => {
                const tile = layout.tiles.find((item) => item.id === id);
                if (!tile) return;
                select("");
                update(id, { hidden: !tile.hidden });
                if (tile.hidden) focus(id);
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              disabled={!editor.undo || editor.saving}
              onClick={() => {
                select("");
                editor.undo?.();
              }}
            >
              復原
            </Button>
            <Button
              size="sm"
              variant="ghost"
              tone="warning"
              disabled={editor.saving}
              onClick={() => {
                select("");
                change(initialBoard(modules));
              }}
            >
              還原預設
            </Button>
          </div>
        </div>
      )}
      <div className={styles.body} inert={editor.saving} data-drag={!!dragged || undefined}>
        {lane("top")}
        {((editing && !narrow) || byLane("left").length + byLane("right").length > 0) && (
          <div
            className={styles.columns}
            data-split={editing || columns || undefined}
            style={{ "--split": `${split}%` } as CSSProperties}
          >
            {lane("left")}
            {editing && width >= 720 && (
              <ResizeHandle
                label="左右欄寬度"
                edge="split"
                min={bounds}
                max={100 - bounds}
                value={split}
                reset={68}
                onPreview={setPreview}
                onCommit={(next) => change({ ...layout, split: next })}
              />
            )}
            {lane("right")}
          </div>
        )}
        {lane("bottom")}
        {!editing && !visible.length && (
          <p className={styles.missing}>所選圖表尚無資料，可編輯版面加入其他模組。</p>
        )}
        {!editing && footer}
      </div>
      <div className={styles.ghost} ref={ghost} hidden={!dragged} aria-hidden="true">
        {modules[dragged]?.title}
      </div>
      <span className={styles.sr} role="status">
        {message}
      </span>
    </div>
  );
}
