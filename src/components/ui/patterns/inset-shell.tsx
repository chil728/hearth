"use client";

import { usePanelWidth } from "../composites/layout/resize";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button as Trigger,
  Dialog as AriaDialog,
  DialogTrigger,
  Popover as AriaPopover,
} from "react-aria-components";
import { AriaIconButton } from "../primitives/aria-button";
import { Avatar, BrandMark, Icon, type IconName, IconButton } from "../primitives/base";
import { Drawer } from "../composites/feedback/feedback";
import { NotificationList, type NotificationItem } from "../composites/feedback/notifications";
import { SegmentedControl } from "../primitives/fields";
import { Sidebar, type SidebarItem } from "../composites/layout/layout";
import pickers from "../composites/forms/pickers.module.css";
import { scrollFadeRef } from "../foundations/scroll-fade";
import { useGuardedNavigation } from "./unsaved-changes";
import { useAppearance } from "../foundations/use-appearance";
import { type Theme, ThemeSwitch } from "../primitives/theme";
import { Tooltip } from "../primitives/tooltip";
import styles from "./inset-shell.module.css";

export type InsetShellUser = {
  name: string;
  role: string;
  src?: string;
};

export type InsetShellLanguage = "zh-Hant" | "en";

export type InsetShellScale = "sm" | "md" | "lg";

const scaleOptions = [
  { value: "sm", label: "較小" },
  { value: "md", label: "標準" },
  { value: "lg", label: "較大" },
] as const satisfies readonly { value: InsetShellScale; label: string }[];

const languageOptions = [
  { value: "zh-Hant", label: "中文" },
  { value: "en", label: "EN" },
] as const satisfies readonly { value: InsetShellLanguage; label: string }[];

export type InsetSidebarMode = "expanded" | "icon" | "hidden";

const sidebarModeOptions = [
  { value: "expanded", label: "展開", icon: "left-panel-open-outline" },
  { value: "icon", label: "圖示", icon: "dock-to-left-outline" },
  { value: "hidden", label: "隱藏", icon: "left-panel-close-outline" },
] as const satisfies readonly { value: InsetSidebarMode; label: string; icon: IconName }[];

export type InsetShellProps = {
  sidebarWidth?: number;
  focused?: boolean;
  onSidebarWidthChange?: (width: number) => void;
  brand?: string;
  spaceName?: string;
  homeHref?: string;
  onLogout?: () => void;
  loginHref?: string;
  profileHref?: string;
  settingsHref?: string;
  navLabel?: string;
  navGroupLabel?: string;
  items: readonly SidebarItem[];
  current?: string;
  user?: InsetShellUser;
  header?: ReactNode;
  navbar?: ReactNode;
  showThemeSwitch?: boolean;
  theme?: Theme;
  defaultTheme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  scale?: InsetShellScale;
  defaultScale?: InsetShellScale;
  onScaleChange?: (scale: InsetShellScale) => void;
  language?: InsetShellLanguage;
  defaultLanguage?: InsetShellLanguage;
  onLanguageChange?: (language: InsetShellLanguage) => void;
  onProfileClick?: () => void;
  onSettingsClick?: () => void;
  notifications?: readonly NotificationItem[];
  onNotificationClick?: (id: string) => void;
  onNotificationDismiss?: (id: string) => void;
  onNotificationsMarkAllRead?: () => void;
  onNotificationsClearRead?: () => void;
  surface?: "panel" | "split";
  panelTone?: "surface" | "subtle" | "workspace";
  defaultOpen?: boolean;
  mode?: InsetSidebarMode;
  defaultMode?: InsetSidebarMode;
  onModeChange?: (mode: InsetSidebarMode) => void;
  embedded?: boolean;
  children: ReactNode;
};

type InsetSidebarContextValue = {
  mainId: string;
  open: boolean;
  mode: InsetSidebarMode;
  setMode: (mode: InsetSidebarMode) => void;
  expanded: boolean;
  isDesktop: boolean;
  hasNavbar: boolean;
  toggle: () => void;
};

const InsetSidebarContext = createContext<InsetSidebarContextValue | null>(null);

export function useInsetSidebar() {
  return useContext(InsetSidebarContext);
}

export function InsetSidebarTrigger() {
  const ctx = useInsetSidebar();
  if (!ctx) return null;
  return (
    <IconButton
      size="sm"
      icon="dock-to-left-outline"
      label={ctx.expanded ? "收合側邊欄" : "展開側邊欄"}
      aria-expanded={ctx.expanded}
      aria-haspopup={ctx.isDesktop ? undefined : "dialog"}
      onClick={ctx.toggle}
    />
  );
}

export function InsetShell({
  sidebarWidth,
  focused,
  onSidebarWidthChange,
  brand = "Hearth",
  spaceName,
  homeHref = "/",
  onLogout,
  loginHref = "/login",
  profileHref,
  settingsHref,
  navLabel = "工作區導覽",
  navGroupLabel = "工作區",
  items,
  current,
  user,
  header,
  navbar,
  showThemeSwitch,
  theme: controlledTheme,
  defaultTheme = "system",
  onThemeChange,
  scale: controlledScale,
  defaultScale = "md",
  onScaleChange,
  language: controlledLanguage,
  defaultLanguage = "zh-Hant",
  onLanguageChange,
  onProfileClick,
  onSettingsClick,
  notifications = [],
  onNotificationClick,
  onNotificationDismiss,
  onNotificationsMarkAllRead,
  onNotificationsClearRead,
  surface = "panel",
  panelTone = "surface",
  defaultOpen = true,
  mode: controlledMode,
  defaultMode,
  onModeChange,
  embedded = false,
  children,
}: InsetShellProps) {
  const nav = usePanelWidth("主導覽寬度", 224, 176, 360, sidebarWidth, onSidebarWidthChange);
  const router = useRouter();
  const leave = useGuardedNavigation();
  const mainId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [isDesktop, setIsDesktop] = useState(true);
  const [uncontrolledMode, setUncontrolledMode] = useState<InsetSidebarMode>(
    defaultMode ?? (defaultOpen ? "expanded" : "hidden"),
  );
  const mode = focused ? "hidden" : controlledMode ?? uncontrolledMode;
  const lastVisibleModeRef = useRef<"expanded" | "icon">(
    (controlledMode ?? defaultMode) === "icon" ? "icon" : "expanded",
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uncontrolledTheme, setUncontrolledTheme] = useState<Theme>(defaultTheme);
  const [uncontrolledScale, setUncontrolledScale] = useState<InsetShellScale>(defaultScale);
  const [uncontrolledLanguage, setUncontrolledLanguage] =
    useState<InsetShellLanguage>(defaultLanguage);

  const scale = controlledScale ?? uncontrolledScale;
  const handleScaleChange = useCallback(
    (next: InsetShellScale) => {
      if (controlledScale === undefined) {
        setUncontrolledScale(next);
      }
      onScaleChange?.(next);
    },
    [controlledScale, onScaleChange],
  );

  const theme = controlledTheme ?? uncontrolledTheme;
  const handleThemeChange = useCallback(
    (next: Theme) => {
      if (controlledTheme === undefined) {
        setUncontrolledTheme(next);
      }
      onThemeChange?.(next);
    },
    [controlledTheme, onThemeChange],
  );

  const language = controlledLanguage ?? uncontrolledLanguage;
  const english=language==="en";
  const handleLanguageChange = useCallback(
    (next: InsetShellLanguage) => {
      if (controlledLanguage === undefined) {
        setUncontrolledLanguage(next);
      }
      onLanguageChange?.(next);
    },
    [controlledLanguage, onLanguageChange],
  );

  const shouldShowThemeSwitch = showThemeSwitch ?? !embedded;
  const open = mode !== "hidden";
  const isIconRail = isDesktop && mode === "icon";
  const expanded = isDesktop ? open : drawerOpen;

  const setMode = useCallback(
    (next: InsetSidebarMode) => {
      if (next !== "hidden") {
        lastVisibleModeRef.current = next;
      }
      if (controlledMode === undefined) {
        setUncontrolledMode(next);
      }
      onModeChange?.(next);
    },
    [controlledMode, onModeChange],
  );

  useAppearance(embedded || !shouldShowThemeSwitch ? undefined : theme, embedded ? undefined : scale);

  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const update = () => {
      const desktop = el.clientWidth > 768;
      setIsDesktop(desktop);
      if (desktop) {
        setDrawerOpen(false);
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  const toggle = useCallback(() => {
    if (isDesktop) {
      const next = mode === "hidden" ? lastVisibleModeRef.current : "hidden";
      setMode(next);
    } else {
      setDrawerOpen((prev) => !prev);
    }
  }, [isDesktop, mode, setMode]);

  useEffect(() => {
    if (embedded || focused) return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        const target = e.target as HTMLElement | null;
        if (!target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) {
          e.preventDefault();
          toggle();
        }
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [embedded, focused, toggle]);

  const hasNavbar = Boolean(navbar);
  const unreadCount = notifications.filter((item) => item.unread).length;
  const notificationLabel = unreadCount > 0 ? `通知，${unreadCount} 則未讀` : "通知";

  const contextValue = useMemo<InsetSidebarContextValue>(
    () => ({ mainId, open, mode, setMode, expanded, isDesktop, hasNavbar, toggle }),
    [expanded, hasNavbar, isDesktop, mainId, mode, open, setMode, toggle],
  );

  function renderSidebarBody(inDrawer: boolean) {
    const compact = !inDrawer && isIconRail;

    return (
      <div
        className={
          inDrawer
            ? styles.drawerInner
            : compact
              ? styles.railInner
              : styles.sidebarInner
        }
      >
        {!inDrawer && (
          <NextLink
            href={homeHref}
            className={compact ? styles.brandCompact : styles.brand}
            aria-label={compact ? (spaceName ? `${brand}，${spaceName}` : brand) : undefined}
          >
            <span className={styles.brandMark} aria-hidden="true">
              <BrandMark />
            </span>
            {compact && <Tooltip label={brand} />}
            {!compact && (
              <span className={styles.brandCopy}>
                <strong>{brand}</strong>
                {spaceName && <span className={styles.brandSub}>{spaceName}</span>}
              </span>
            )}
          </NextLink>
        )}

        <div className={compact ? styles.railNavWrap : styles.navWrap}>
          {compact ? (
            <nav className={styles.railNav} aria-label={navLabel}>
              {items.map((item) => (
                <NextLink
                  key={item.href}
                  href={item.href}
                  className={styles.railNavLink}
                  aria-label={item.label}
                  aria-current={item.href === current ? "page" : undefined}
                >
                  <Tooltip label={item.label} />
                  {item.icon ? (
                    <Icon name={item.icon} />
                  ) : (
                    <span>{Array.from(item.label.trim())[0]}</span>
                  )}
                </NextLink>
              ))}
            </nav>
          ) : (
            <>
              {navGroupLabel && <span className={styles.groupLabel}>{navGroupLabel}</span>}
              <Sidebar
                label={navLabel}
                items={items}
                current={current}
                onNavigate={inDrawer ? () => setDrawerOpen(false) : undefined}
              />
            </>
          )}
        </div>

        {(shouldShowThemeSwitch || user) && (
          <div className={compact ? styles.footerCompact : styles.footer}>
            {user ? (
              <div className={compact ? styles.footerUserStack : styles.footerUserRow}>
                <DialogTrigger>
                  <Trigger
                    className={compact ? styles.userTriggerCompact : styles.userTrigger}
                    aria-label={`帳號選單，目前為${user.name}`}
                  >
                    <Avatar name={user.name} src={user.src} size="sm" />
                    {compact && <Tooltip label={user.name} />}
                    {!compact && (
                      <>
                        <span className={styles.brandCopy}>
                          <strong>{user.name}</strong>
                          <span className={styles.brandSub}>{user.role}</span>
                        </span>
                        <Icon name="unfold-more" size="sm" />
                      </>
                    )}
                  </Trigger>
                  <AriaPopover
                    className={pickers.popup}
                    placement={compact ? "right bottom" : "top start"}
                    offset={compact ? 10 : 6}
                    data-size="sm"
                  >
                    <AriaDialog
                      ref={scrollFadeRef}
                      aria-label="帳號與偏好設定"
                      className={styles.userMenuDialog}
                    >
                      {({ close }) => (
                        <>
                          <button
                            type="button"
                            className={styles.menuProfileBtn}
                            onClick={() => {
                              close();
                              if (inDrawer) setDrawerOpen(false);
                              if (onProfileClick) {
                                onProfileClick();
                              } else if (profileHref) {
                                leave(() => router.push(profileHref));
                              }
                            }}
                          >
                            <Avatar name={user.name} src={user.src} size="sm" />
                            <span className={styles.brandCopy}>
                              <strong>{user.name}</strong>
                              <span className={styles.brandSub}>{english?"Profile":"個人資料"}</span>
                            </span>
                          </button>

                          <div className={styles.menuPrefsSection}>
                            {shouldShowThemeSwitch && (
                              <div className={styles.menuPrefRow}>
                                <span className={styles.themeLabel}>{english?"Theme":"外觀"}</span>
                                <ThemeSwitch
                                  label="外觀主題"
                                  value={theme}
                                  onChange={handleThemeChange}
                                  sync={false}
                                />
                              </div>
                            )}
                            <div className={styles.menuPrefRow}>
                              <span className={styles.themeLabel}>{english?"Size":"大小"}</span>
                              <SegmentedControl
                                label="顯示大小"
                                options={scaleOptions}
                                value={scale}
                                onChange={handleScaleChange}
                                size="sm"
                              />
                            </div>
                            <div className={styles.menuPrefRow}>
                              <span className={styles.themeLabel}>{english?"Language":"語言"}</span>
                              <SegmentedControl
                                label="導覽與日期語言"
                                options={languageOptions}
                                value={language}
                                onChange={handleLanguageChange}
                                size="sm"
                              />
                            </div>
                            {isDesktop && !inDrawer && (
                              <div className={styles.menuPrefRow}>
                                <span className={styles.themeLabel}>{english?"Sidebar":"側欄"}</span>
                                <SegmentedControl
                                  label="側邊欄顯示模式"
                                  options={sidebarModeOptions}
                                  value={mode}
                                  onChange={(next) => {
                                    setMode(next);
                                    if (next === "hidden") close();
                                  }}
                                  size="sm"
                                />
                              </div>
                            )}
                          </div>

                          <div className={styles.menuActions}>
                            <button
                              type="button"
                              className={styles.menuActionBtn}
                              onClick={() => {
                                close();
                                if (inDrawer) setDrawerOpen(false);
                                if (onSettingsClick) {
                                  onSettingsClick();
                                } else if (settingsHref) {
                                  leave(() => router.push(settingsHref));
                                }
                              }}
                            >
                              <Icon name="settings-outline" size="sm" />
                              <span>{english?"Settings":"設定"}</span>
                            </button>
                            <button
                              type="button"
                              className={styles.menuActionBtn}
                              onClick={() => {
                                close();
                                if (inDrawer) setDrawerOpen(false);
                                leave(() => router.push(homeHref));
                              }}
                            >
                              <Icon name="home-outline" size="sm" />
                              <span>{english?"Home":"回到首頁"}</span>
                            </button>
                            <button
                              type="button"
                              className={styles.menuActionBtn}
                              onClick={() => {
                                close();
                                if (inDrawer) setDrawerOpen(false);
                                if (onLogout) leave(onLogout, true);
                                else leave(() => router.push(loginHref));
                              }}
                            >
                              {!onLogout && <Icon name="login" size="sm" />}
                              <span>{english?(onLogout?"Sign out":"Sign in"):onLogout ? "登出" : "登入"}</span>
                            </button>
                          </div>
                        </>
                      )}
                    </AriaDialog>
                  </AriaPopover>
                </DialogTrigger>

                <DialogTrigger>
                  <span className={styles.notifyWrap}>
                    <AriaIconButton
                      icon={unreadCount > 0 ? "notifications" : "notifications-outline"}
                      label={notificationLabel}
                      size="sm"
                      variant="ghost"
                    />
                    {unreadCount > 0 && <span className={styles.notifyDot} aria-hidden="true" />}
                  </span>
                  <AriaPopover
                    className={pickers.popup}
                    placement={compact ? "right bottom" : "top start"}
                    offset={compact ? 10 : 8}
                  >
                    <AriaDialog
                      ref={scrollFadeRef}
                      aria-label={english ? "Notifications" : "通知"}
                      className={styles.notifyDialog}
                    >
                      <NotificationList
                        title={english ? "Notifications" : "通知"}
                        items={notifications}
                        onItemClick={onNotificationClick}
                        onDismiss={onNotificationDismiss}
                        onMarkAllRead={onNotificationsMarkAllRead}
                        onClearRead={onNotificationsClearRead}
                      />
                    </AriaDialog>
                  </AriaPopover>
                </DialogTrigger>
              </div>
            ) : (
              shouldShowThemeSwitch &&
              !compact && (
                <div className={styles.themeRow}>
                  <span className={styles.themeLabel}>外觀</span>
                  <ThemeSwitch
                    label="外觀主題"
                    value={theme}
                    onChange={handleThemeChange}
                    sync={false}
                  />
                </div>
              )
            )}
          </div>
        )}
      </div>
    );
  }

  const StageEl = surface === "panel" && !embedded ? "main" : "div";

  return (
    <InsetSidebarContext.Provider value={contextValue}>
      <div
        ref={rootRef}
        className={styles.host}
        data-embedded={embedded || undefined}
        data-theme-preview={embedded && shouldShowThemeSwitch ? theme : undefined}
        data-scale-preview={embedded && shouldShowThemeSwitch ? scale : undefined}
      >
        <div
          className={styles.shell}
          style={{ "--nav-width": `${nav.width}px` } as React.CSSProperties}
          data-mode={isDesktop ? mode : "hidden"}
          data-collapsed={isDesktop && !open ? "true" : undefined}
        >
          {!embedded && (
            <a href={`#${mainId}`} className={styles.skip}>
              跳到主要內容
            </a>
          )}

          <aside
            className={styles.sidebar}
            aria-label={navLabel}
            aria-hidden={!isDesktop || !open}
            inert={!isDesktop || !open}
          >
            {renderSidebarBody(false)}
            {isDesktop && mode === "expanded" && nav.handle}
          </aside>

          {surface === "panel" ? (
            <StageEl id={mainId} tabIndex={-1} className={styles.panel} data-tone={panelTone}>
              {navbar ?? (
                <header className={styles.panelHeader}>
                  <InsetSidebarTrigger />
                  {header && (
                    <>
                      <span className={styles.headerSep} aria-hidden="true" />
                      <div className={styles.headerContent}>{header}</div>
                    </>
                  )}
                </header>
              )}
              <div className={styles.panelBody}>{children}</div>
            </StageEl>
          ) : (
            <div className={styles.splitStage}>
              {navbar}
              <div className={styles.splitBody}>{children}</div>
            </div>
          )}

          <Drawer
            title={brand}
            open={!focused && !isDesktop && drawerOpen}
            onClose={() => setDrawerOpen(false)}
            side="left"
          >
            {renderSidebarBody(true)}
          </Drawer>
        </div>
      </div>
    </InsetSidebarContext.Provider>
  );
}
