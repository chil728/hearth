"use client";

import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
} from "react";
import {
  Button as Trigger,
  Dialog as AriaDialog,
  DialogTrigger,
  Modal,
  ModalOverlay,
  Popover as AriaPopover,
} from "react-aria-components";
import { Button, type ButtonVariant, Icon, IconButton, type IconName, type Size, type Tone } from "../../primitives/base";
import { AriaIconButton } from "../../primitives/aria-button";
import pickers from "../forms/pickers.module.css";
import { scrollFadeRef } from "../../foundations/scroll-fade";
import styles from "./feedback.module.css";

type OverlayProps = {
  pending?: boolean;
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};
type Side = "left" | "right" | "bottom";

export function Drawer({ side = "right", ...props }: OverlayProps & { side?: Side; width?: number }) {
  return <Overlay {...props} placement={side} />;
}

export function Dialog({ placement, ...props }: OverlayProps & { placement?: "center" | "side" }) {
  return <Overlay {...props} placement={placement === "side" ? "left" : "center"} />;
}

function Overlay({
  title,
  open,
  onClose,
  children,
  placement,
  pending,
  footer,
  width,
}: OverlayProps & { placement: "center" | Side; width?: number }) {
  const id = useId();
  const isDrawer = placement !== "center";
  const panelRef = useRef<HTMLDivElement>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    startTime: number;
    lastPos: number;
    lastTime: number;
    velocity: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setDragOffset(0);
      setDragging(false);
      dragRef.current = null;
    }
  }, [open]);

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (pending || !isDrawer || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input, textarea, select, [role='slider'], [role='option'], [role='separator']")) {
      return;
    }
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      lastPos: placement === "bottom" ? event.clientY : event.clientX,
      lastTime: performance.now(),
      velocity: 0,
      active: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || !panel || drag.id !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const axisDelta =
      placement === "bottom" ? dy : placement === "right" ? dx : -dx;
    const crossDelta = placement === "bottom" ? Math.abs(dx) : Math.abs(dy);

    if (!drag.active) {
      if (Math.abs(axisDelta) < 8) return;
      if (crossDelta > Math.abs(axisDelta)) {
        dragRef.current = null;
        return;
      }
      // For bottom drawers, only drag-dismiss when scrolled to top
      if (placement === "bottom" && panel.scrollTop > 0 && axisDelta > 0) {
        dragRef.current = null;
        return;
      }
      drag.active = true;
      setDragging(true);
      panel.setPointerCapture(event.pointerId);
    }

    const now = performance.now();
    const pos = placement === "bottom" ? event.clientY : event.clientX;
    const dt = Math.max(1, now - drag.lastTime);
    const signedStep = placement === "left" ? -(pos - drag.lastPos) : pos - drag.lastPos;
    drag.velocity = signedStep / dt;
    drag.lastPos = pos;
    drag.lastTime = now;

    // Gentle rubber-band resistance if pulled inward past 0
    const offset = axisDelta < 0 ? axisDelta * 0.16 : axisDelta;
    setDragOffset(offset);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    const panel = panelRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (drag.active && panel?.hasPointerCapture(event.pointerId)) {
      panel.releasePointerCapture(event.pointerId);
    }
    if (!drag.active) return;

    const extent = panel
      ? placement === "bottom"
        ? panel.offsetHeight
        : panel.offsetWidth
      : 300;
    const threshold = Math.min(110, extent * 0.3);
    const shouldClose = dragOffset > threshold || (dragOffset > 28 && drag.velocity > 0.45);

    setDragging(false);
    setDragOffset(0);
    if (event.type !== "pointercancel" && !pending && shouldClose) {
      onClose();
    }
  }

  const dragRatio = Math.max(0, Math.min(1, dragOffset / 260));
  const dragTransform =
    placement === "bottom"
      ? `translate3d(0, ${dragOffset}px, 0)`
      : placement === "right"
        ? `translate3d(${dragOffset}px, 0, 0)`
        : placement === "left"
          ? `translate3d(${-dragOffset}px, 0, 0)`
          : undefined;

  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
      isDismissable={!pending}
      isKeyboardDismissDisabled={pending}
      className={styles.overlay}
      data-placement={placement}
      style={
        dragging
          ? ({ "--backdrop-opacity": String(1 - dragRatio * 0.72) } as CSSProperties)
          : undefined
      }
    >
      <Modal
        className={styles.dialog}
        data-placement={placement}
        data-dragging={dragging || undefined}
        data-footer={!!footer || undefined}
        style={{
          transform: dragOffset ? dragTransform : undefined,
          width: width ? `min(${width}px, 100%)` : undefined,
        }}
      >
        <div
          ref={panelRef}
          className={styles.dragArea}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {placement === "bottom" && <span className={styles.handle} aria-hidden="true" />}
          <AriaDialog className={styles.content} aria-labelledby={id}>
            <div className={styles.heading}>
              <h2 id={id}>{title}</h2>
              <IconButton icon="close" label="關閉" disabled={pending} onClick={onClose} />
            </div>
            {footer ? <div className={styles.scrollBody}>{children}</div> : children}
            {footer}
          </AriaDialog>
        </div>
      </Modal>
    </ModalOverlay>
  );
}

export function Popover({
  label,
  icon,
  iconOnly = false,
  wide = false,
  variant = "secondary",
  children,
  size = "md",
}: {
  label: string;
  icon?: IconName;
  iconOnly?: boolean;
  wide?: boolean;
  variant?: Exclude<ButtonVariant, "inline" | "field" | "entry">;
  children: ReactNode | ((props: { close: () => void }) => ReactNode);
  size?: Size;
}) {
  return (
    <DialogTrigger>
      {iconOnly && icon ? (
        <AriaIconButton icon={icon} label={label} size={size} variant={variant} />
      ) : (
        <Trigger render={props => (
          <Button {...props} size={size} variant={variant} icon={icon}>{label}</Button>
        )} />
      )}
      <AriaPopover className={pickers.popup} placement="bottom end" offset={8}>
        <AriaDialog
          ref={scrollFadeRef}
          aria-label={label}
          className={styles.popover}
          data-wide={wide || undefined}
        >
          {children}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}

export type ToastTone = Exclude<Tone, "neutral">;
const icons = {
  info: "info-outline",
  success: "check-circle-outline",
  warning: "warning-outline",
  danger: "error-outline",
} as const;

export function Alert({ tone = "info", children }: { tone?: ToastTone; children: ReactNode }) {
  return (
    <div className={styles.alert} data-tone={tone} role={tone === "danger" ? "alert" : "status"}>
      <span className={styles.alertIcon} aria-hidden="true">
        <Icon name={icons[tone]} size="sm" />
      </span>
      <span className={styles.alertText}>{children}</span>
    </div>
  );
}

export function EmptyState({
  title,
  message,
  icon,
  illustration,
  action,
  size = "md",
  error,
}: {
  title?: string;
  message?: string;
  icon?: IconName;
  illustration?: ReactNode;
  action?: ReactNode;
  size?: Size;
  error?: boolean;
}) {
  const displayIcon = icon ?? (error ? "error-outline" : undefined);
  return (
    <div className={styles.empty} data-size={size} data-error={error || undefined}>
      {illustration ? (
        <div className={styles.emptyIllustration} aria-hidden="true">
          {illustration}
        </div>
      ) : displayIcon ? (
        <span className={styles.emptyIcon} aria-hidden="true">
          <Icon name={displayIcon} />
        </span>
      ) : null}
      <div className={styles.emptyCopy} role={error ? "alert" : "status"}>
        {title && <strong className={styles.emptyTitle}>{title}</strong>}
        {message && <span className={styles.emptyMessage}>{message}</span>}
      </div>
      {action && <div className={styles.emptyAction}>{action}</div>}
    </div>
  );
}

export function Loading({
  label = "載入中",
  detail,
  size = "md",
}: {
  label?: string;
  detail?: string;
  size?: Size;
}) {
  const isInline = size === "sm";
  return (
    <div className={styles.loading} data-size={size} role="status" aria-live="polite">
      <div className={styles.hearthLoader} aria-hidden="true">
        <svg viewBox="0 0 64 64" fill="none" focusable="false" aria-hidden="true">
          <path
            className={styles.hearthArchTrack}
            d="M12 54V33a20 20 0 0 1 40 0v21"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.hearthArchSweep}
            d="M12 54V33a20 20 0 0 1 40 0v21"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className={styles.hearthFlame}
            d="M32 27c4.5 6.8 9 11.4 9 17.1A9 9 0 0 1 23 44.1C23 38.4 27.5 33.8 32 27Z"
          />
          <circle className={styles.hearthEmberA} cx="28" cy="24" r="2.2" />
          <circle className={styles.hearthEmberB} cx="36" cy="21" r="1.8" />
          <line
            className={styles.hearthSill}
            x1="8"
            y1="56"
            x2="56"
            y2="56"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {isInline ? (
        <span className={styles.loadingLabel}>{label}</span>
      ) : (
        <div className={styles.loadingCopy}>
          <span className={styles.loadingLabel}>{label}</span>
          {detail && <span className={styles.loadingDetail}>{detail}</span>}
          {size === "lg" && (
            <span className={styles.loadingTrack} aria-hidden="true">
              <span className={styles.loadingBar} />
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastOptions = {
  tone?: ToastTone;
  action?: ToastAction;
  duration?: number;
};

export function Toast({
  message,
  tone = "info",
  action,
  onClose,
  duration,
}: {
  message: string;
  tone?: ToastTone;
  action?: ToastAction;
  onClose: () => void;
  duration?: number;
}) {
  const effectiveDuration = duration ?? (tone === "danger" ? 6000 : 4000);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ id: number; y: number } | null>(null);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useEffectEvent(() => {
    if (exiting) return;
    setExiting(true);
    exitTimer.current = setTimeout(() => {
      onClose();
    }, 160);
  });

  useEffect(() => {
    return () => {
      if (exitTimer.current) clearTimeout(exitTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!message || hovered || focused || dragging || exiting || effectiveDuration <= 0) return;
    const timer = setTimeout(() => dismiss(), effectiveDuration);
    return () => clearTimeout(timer);
  }, [message, effectiveDuration, hovered, focused, dragging, exiting]);

  if (!message) return null;

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      aria-atomic="true"
      className={styles.toast}
      data-tone={tone}
      data-exiting={exiting || undefined}
      data-dragging={dragging || undefined}
      style={
        dragY !== 0
          ? {
              transform: `translate3d(0, ${dragY}px, 0)`,
              opacity: Math.max(0.25, 1 - Math.max(0, dragY) / 96),
            }
          : undefined
      }
      onPointerEnter={(e) => setHovered(e.pointerType === "mouse")}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={(e) => {
        if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
        dragStart.current = { id: e.pointerId, y: e.clientY };
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!dragStart.current || dragStart.current.id !== e.pointerId) return;
        const dy = e.clientY - dragStart.current.y;
        setDragY(dy < 0 ? dy * 0.2 : dy);
      }}
      onPointerUp={(e) => {
        if (!dragStart.current || dragStart.current.id !== e.pointerId) return;
        dragStart.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setDragging(false);
        if (dragY > 36) {
          dismiss();
        } else {
          setDragY(0);
        }
      }}
    >
      <Icon name={icons[tone]} />
      <span className={styles.toastMessage}>{message}</span>
      {action && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            action.onClick();
            dismiss();
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          {action.label}
        </Button>
      )}
      <span className={styles.toastClose}>
        <IconButton
          size="sm"
          icon="close"
          label="關閉通知"
          onClick={() => dismiss()}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </span>
    </div>
  );
}

export type Notify = (message: string, toneOrOptions?: ToastTone | ToastOptions) => void;

export function useToast() {
  const [notice, setNotice] = useState<{
    id: number;
    message: string;
    tone: ToastTone;
    action?: ToastAction;
    duration?: number;
  }>({ id: 0, message: "", tone: "info" });

  const notify = useCallback<Notify>((message, toneOrOptions = "info") => {
    const opts: ToastOptions =
      typeof toneOrOptions === "string" ? { tone: toneOrOptions } : toneOrOptions;
    setNotice((previous) => ({
      id: previous.id + 1,
      message,
      tone: opts.tone ?? "info",
      action: opts.action,
      duration: opts.duration,
    }));
  }, []);

  const dismiss = useCallback(() => {
    setNotice((previous) => (previous.message ? { ...previous, message: "" } : previous));
  }, []);

  const toast = notice.message ? (
    <Toast
      key={notice.id}
      message={notice.message}
      tone={notice.tone}
      action={notice.action}
      duration={notice.duration}
      onClose={dismiss}
    />
  ) : null;
  return { notify, toast, dismiss };
}
