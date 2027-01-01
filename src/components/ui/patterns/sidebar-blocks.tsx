"use client";

import { type CSSProperties, useId, useLayoutEffect, useRef, useState } from "react";
import { Avatar, Badge, Button, Icon, type IconName, IconButton, Text } from "../primitives/base";
import { Progress } from "../composites/display/data";
import { Alert } from "../composites/feedback/feedback";
import { Checkbox, Form, SegmentedControl, Switch, TextField } from "../primitives/fields";
import { Slider } from "../composites/forms/inputs";
import { Card, Stack } from "../composites/layout/layout";
import { Tabs } from "../composites/layout/navigation";
import { Select } from "../composites/forms/pickers";
import styles from "./sidebar-blocks.module.css";

type NavSection = {
  id: "schedule" | "lists" | "members" | "settings";
  label: string;
  icon: IconName;
  count: number;
  summary: string;
  children: readonly {
    id: string;
    label: string;
    meta: string;
    tone?: "info" | "success" | "warning" | "neutral";
  }[];
};

const defaultSections: readonly NavSection[] = [
  {
    id: "schedule",
    label: "行程",
    icon: "calendar-month-outline",
    count: 3,
    summary: "本週共享活動與聚餐安排",
    children: [
      { id: "picnic", label: "河濱野餐", meta: "12/13 09:30", tone: "success" },
      { id: "dinner", label: "家庭聚餐", meta: "12/13 18:30", tone: "info" },
      { id: "walk", label: "公園散步", meta: "12/19 10:00", tone: "warning" },
    ],
  },
  {
    id: "lists",
    label: "共享清單",
    icon: "check-circle-outline",
    count: 3,
    summary: "出遊裝備、採買與家務進度",
    children: [
      { id: "water", label: "水壺", meta: "已完成", tone: "success" },
      { id: "lunch", label: "餐盒", meta: "待準備", tone: "neutral" },
      { id: "mat", label: "野餐墊", meta: "待準備", tone: "neutral" },
    ],
  },
  {
    id: "members",
    label: "成員",
    icon: "group-outline",
    count: 3,
    summary: "成員權限與提醒設定",
    children: [
      { id: "lin", label: "林家豪", meta: "管理員", tone: "info" },
      { id: "an", label: "小安", meta: "成員", tone: "neutral" },
      { id: "qing", label: "小晴", meta: "成員", tone: "neutral" },
    ],
  },
  {
    id: "settings",
    label: "空間設定",
    icon: "settings-outline",
    count: 2,
    summary: "通知時間與共享權限偏好",
    children: [
      { id: "notify", label: "行前提醒", meta: "提前 15 分鐘", tone: "success" },
      { id: "sync", label: "月曆同步", meta: "24 小時制", tone: "neutral" },
    ],
  },
];

/* 1. Inset Sidebar Variant (outer canvas + borderless sidebar + ONE inset panel with open interior) */
export function SidebarInsetBlock({
  brand = "Hearth",
  user = { name: "林家豪", role: "管理員" },
}: {
  brand?: string;
  user?: { name: string; role: string; src?: string };
}) {
  const [open, setOpen] = useState(true);
  const [activeSection, setActiveSection] = useState<NavSection["id"]>(defaultSections[0].id);
  const [expandedGroup, setExpandedGroup] = useState<string | null>(defaultSections[0].id);
  const [activeSub, setActiveSub] = useState(defaultSections[0].children[0].id);
  const [checkedIds, setCheckedIds] = useState<readonly string[]>(["water"]);
  const [quickNotify, setQuickNotify] = useState(true);

  const section = defaultSections.find((item) => item.id === activeSection) ?? defaultSections[0];
  const subItem = section.children.find((child) => child.id === activeSub) ?? section.children[0];

  function toggleListItem(id: string) {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div className={styles.insetShell} data-collapsed={!open || undefined}>
      <aside className={styles.insetSidebar} aria-label="內嵌側欄導覽" aria-hidden={!open}>
        <div className={styles.sidebarInner}>
          <div className={styles.sidebarBrand}>
            <span className={styles.brandMark}>
              <Icon name="family-home" size="sm" />
            </span>
            <div className={styles.brandCopy}>
              <strong>{brand}</strong>
              <Text muted small>
                共享空間
              </Text>
            </div>
          </div>

          <nav className={styles.insetNav} aria-label="主要功能">
            <span className={styles.groupLabel}>工作區</span>
            {defaultSections.map((item) => {
              const isCurrent = item.id === section.id;
              const isExpanded = expandedGroup === item.id;
              return (
                <div key={item.id} className={styles.navGroup}>
                  <button
                    type="button"
                    className={styles.insetNavBtn}
                    aria-current={isCurrent ? "page" : undefined}
                    aria-expanded={isExpanded}
                    data-no-press=""
                    onClick={() => {
                      setActiveSection(item.id);
                      setActiveSub(item.children[0].id);
                      setExpandedGroup((prev) => (prev === item.id ? null : item.id));
                    }}
                  >
                    <Icon name={item.icon} size="sm" />
                    <span className={styles.navLabel}>{item.label}</span>
                    <span className={styles.navTrailing}>
                      <span className={styles.navCount}>{item.count}</span>
                      <span className={styles.chevron} data-open={isExpanded || undefined}>
                        <Icon name="chevron-right" size="sm" />
                      </span>
                    </span>
                  </button>
                  <div className={styles.subWrap} data-open={isExpanded || undefined}>
                    <div className={styles.subList}>
                      {item.children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          className={styles.subBtn}
                          data-active={isCurrent && child.id === subItem.id ? "true" : undefined}
                          data-no-press=""
                          onClick={() => {
                            setActiveSection(item.id);
                            setActiveSub(child.id);
                          }}
                        >
                          <span>{child.label}</span>
                          <span className={styles.subMeta}>{child.meta}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>

          <div className={styles.sidebarFooter}>
            <Avatar name={user.name} src={user.src} size="sm" />
            <div className={styles.brandCopy}>
              <strong>{user.name}</strong>
              <Text muted small>
                {user.role}
              </Text>
            </div>
          </div>
        </div>
      </aside>

      <div className={styles.insetPanel}>
        <header className={styles.insetHeader}>
          <IconButton
            size="sm"
            icon="dock-to-left-outline"
            label={open ? "收合側邊欄" : "展開側邊欄"}
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
          />
          <span className={styles.headerSep} aria-hidden="true" />
          <div className={styles.crumbTrail}>
            <Text muted small>
              {section.label}
            </Text>
            <Icon name="chevron-right" size="sm" />
            <Text small>{subItem.label}</Text>
          </div>
          <div className={styles.headerRight}>
            <Badge size="sm" tone={subItem.tone ?? "info"}>
              {subItem.meta}
            </Badge>
          </div>
        </header>

        <div className={styles.insetContent}>
          <div className={styles.insetHero}>
            <Stack gap={4}>
              <h3>{section.label}</h3>
              <Text muted small>
                {section.summary}
              </Text>
            </Stack>
            <Badge size="sm" tone="info">
              {section.count} 項
            </Badge>
          </div>

          {section.id === "lists" ? (
            <Stack gap={12}>
              <Progress
                label="野餐準備進度"
                size="sm"
                value={checkedIds.length}
                max={section.children.length}
              />
              <Stack gap={4}>
                {section.children.map((item) => (
                  <Checkbox
                    key={item.id}
                    size="sm"
                    label={item.label}
                    checked={checkedIds.includes(item.id)}
                    onChange={() => toggleListItem(item.id)}
                  />
                ))}
              </Stack>
            </Stack>
          ) : section.id === "settings" ? (
            <Stack gap={12}>
              <Switch
                size="sm"
                label="行程異動即時提醒"
                checked={quickNotify}
                onChange={(e) => setQuickNotify(e.target.checked)}
              />
              <Text muted small>
                {quickNotify ? "目前會在行程前 15 分鐘通知全體成員。" : "已暫停自動行前通知。"}
              </Text>
            </Stack>
          ) : (
            <div className={styles.insetCards}>
              {section.children.map((child) => (
                <Card
                  key={child.id}
                  variant="interactive"
                  padding={12}
                  selected={child.id === subItem.id}
                  leading={
                    section.id === "members" ? <Avatar name={child.label} size="sm" /> : undefined
                  }
                  title={child.label}
                  subtitle={child.meta}
                  onClick={() => setActiveSub(child.id)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* 2. Collapsible Icon Rail + Hover/Focus Floating Menu (inset layout + open interior) */
export function SidebarTooltipBlock() {
  const [collapsed, setCollapsed] = useState(true);
  const [activeId, setActiveId] = useState<NavSection["id"]>(defaultSections[0].id);
  const [activeSub, setActiveSub] = useState(defaultSections[0].children[0].id);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [animated, setAnimated] = useState(false);

  const activeSection = defaultSections.find((item) => item.id === activeId) ?? defaultSections[0];
  const currentChild =
    activeSection.children.find((child) => child.id === activeSub) ?? activeSection.children[0];

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !activeId) return;
    const measure = () => {
      const btn = list.querySelector<HTMLElement>('[aria-current="page"]');
      if (!btn) return;
      setIndicator((prev) => {
        if (prev && (prev.top !== btn.offsetTop || prev.height !== btn.offsetHeight)) {
          setAnimated(true);
        }
        return { top: btn.offsetTop, height: btn.offsetHeight };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeId]);

  return (
    <div className={styles.railShell} data-collapsed={collapsed || undefined}>
      <aside className={styles.railSidebar} aria-label="圖示收合側邊欄">
        <div className={styles.railTop}>
          <span className={styles.brandMark}>
            <Icon name="family-home" size="sm" />
          </span>
          {!collapsed && <strong className={styles.railBrandText}>Hearth</strong>}
          <IconButton
            size="sm"
            icon="dock-to-left-outline"
            label={collapsed ? "展開側邊欄" : "收合為圖示列"}
            aria-expanded={!collapsed}
            onClick={() => {
              setCollapsed((prev) => !prev);
              setHoveredId(null);
            }}
          />
        </div>

        <div
          ref={listRef}
          className={styles.railNav}
          data-measured={indicator ? "true" : undefined}
          data-animated={animated ? "true" : undefined}
        >
          {indicator && (
            <span
              className={styles.railIndicator}
              aria-hidden="true"
              style={
                {
                  "--rail-y": `${indicator.top}px`,
                  "--rail-h": `${indicator.height}px`,
                } as CSSProperties
              }
            />
          )}
          {defaultSections.map((section) => {
            const isActive = section.id === activeSection.id;
            const showCard = collapsed && hoveredId === section.id;
            return (
              <div
                key={section.id}
                className={styles.railItemWrap}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && collapsed) setHoveredId(section.id);
                }}
                onPointerLeave={() => setHoveredId((prev) => (prev === section.id ? null : prev))}
                onFocusCapture={() => collapsed && setHoveredId(section.id)}
                onBlurCapture={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setHoveredId((prev) => (prev === section.id ? null : prev));
                  }
                }}
              >
                <button
                  type="button"
                  className={styles.railBtn}
                  aria-label={section.label}
                  aria-current={isActive ? "page" : undefined}
                  data-no-press=""
                  onClick={() => {
                    setActiveId(section.id);
                    setActiveSub(section.children[0].id);
                  }}
                >
                  <Icon name={section.icon} size="sm" />
                  {!collapsed && (
                    <>
                      <span className={styles.railLabel}>{section.label}</span>
                      <span className={styles.navTrailing}>
                        <span className={styles.navCount}>{section.count}</span>
                      </span>
                    </>
                  )}
                </button>

                {showCard && (
                  <section className={styles.tooltipCard} aria-label={section.label}>
                    <div className={styles.tooltipHead}>
                      <strong>{section.label}</strong>
                      <Badge size="sm">{section.count} 項</Badge>
                    </div>
                    <Text muted small>
                      {section.summary}
                    </Text>
                    <div className={styles.tooltipLinks}>
                      {section.children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          className={styles.tooltipLink}
                          data-active={
                            isActive && child.id === currentChild.id ? "true" : undefined
                          }
                          onClick={() => {
                            setActiveId(section.id);
                            setActiveSub(child.id);
                            setHoveredId(null);
                          }}
                        >
                          <span>{child.label}</span>
                          <span className={styles.subMeta}>{child.meta}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            );
          })}
        </div>
      </aside>

      <div className={styles.railStage}>
        <div className={styles.railStageHeader}>
          <Stack gap={4}>
            <h3>{activeSection.label}</h3>
            <Text muted small>
              {collapsed ? "滑過或聚焦左側圖示可展開浮動選單卡" : activeSection.summary}
            </Text>
          </Stack>
          <Badge size="sm" tone={currentChild.tone ?? "info"}>
            {currentChild.label}
          </Badge>
        </div>
        <div className={styles.insetCards}>
          {activeSection.children.map((child) => (
            <Card
              key={child.id}
              variant="interactive"
              padding={12}
              selected={child.id === currentChild.id}
              title={child.label}
              subtitle={child.meta}
              onClick={() => setActiveSub(child.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* 3. SettingsBlock (open form layout, zero outer card box) */
export function SettingsBlock({ onSaved }: { onSaved?: () => void } = {}) {
  const [spaceName, setSpaceName] = useState("林家共享空間");
  const [reminder, setReminder] = useState("push");
  const [advanceMin, setAdvanceMin] = useState(15);
  const [weekStart, setWeekStart] = useState("sun");
  const [notifyPush, setNotifyPush] = useState(true);
  const [notifyDigest, setNotifyDigest] = useState(false);
  const [saved, setSaved] = useState(false);

  function resetDefaults() {
    setSpaceName("林家共享空間");
    setReminder("push");
    setAdvanceMin(15);
    setWeekStart("sun");
    setNotifyPush(true);
    setNotifyDigest(false);
    setSaved(false);
  }

  return (
    <Form
      label="空間設定"
      onSubmit={(event) => {
        event.preventDefault();
        setSaved(true);
        onSaved?.();
      }}
    >
      <div className={styles.settingsGrid}>
        <div className={styles.settingsRow}>
          <div className={styles.settingsInfo}>
            <strong>空間名稱</strong>
            <Text muted small>
              顯示在頁首與邀請訊息中
            </Text>
          </div>
          <div className={styles.inlineControl}>
            <TextField
              label="空間名稱"
              size="sm"
              value={spaceName}
              onChange={(e) => {
                setSpaceName(e.target.value);
                setSaved(false);
              }}
            />
          </div>
        </div>

        <div className={styles.settingsRow}>
          <div className={styles.settingsInfo}>
            <strong>每週起始日</strong>
            <Text muted small>
              套用至所有成員的行事曆檢視
            </Text>
          </div>
          <div className={styles.inlineEnd}>
            <SegmentedControl
              label="每週起始日"
              size="sm"
              value={weekStart}
              onChange={(next) => {
                setWeekStart(next);
                setSaved(false);
              }}
              options={[
                { value: "sun", label: "週日" },
                { value: "mon", label: "週一" },
              ]}
            />
          </div>
        </div>

        <div className={styles.settingsRow}>
          <div className={styles.settingsInfo}>
            <strong>通知方式</strong>
            <Text muted small>
              選擇行程異動與提醒的送達管道
            </Text>
          </div>
          <div className={styles.inlineControl}>
            <Select
              label="通知方式"
              size="sm"
              value={reminder}
              onChange={(val) => {
                if (val) setReminder(val);
                setSaved(false);
              }}
              options={[
                { value: "push", label: "裝置推播" },
                { value: "email", label: "電子郵件" },
                { value: "both", label: "推播與信件" },
                { value: "off", label: "僅站內提示" },
              ]}
            />
          </div>
        </div>

        <div className={styles.settingsRow}>
          <div className={styles.settingsInfo}>
            <strong>預設提前提醒</strong>
            <Text muted small>
              目前設定為活動開始前 {advanceMin} 分鐘
            </Text>
          </div>
          <div className={styles.inlineControl}>
            <Slider
              label="預設提前提醒（分鐘）"
              size="sm"
              min={0}
              max={60}
              step={5}
              value={advanceMin}
              onChange={(val) => {
                setAdvanceMin(val);
                setSaved(false);
              }}
            />
          </div>
        </div>

        <div className={styles.settingsRow}>
          <div className={styles.settingsInfo}>
            <strong>行程異動即時通知</strong>
            <Text muted small>
              成員新增或修改活動時立即發送提醒
            </Text>
          </div>
          <div className={styles.inlineEnd}>
            <Switch
              size="sm"
              label="行程異動即時通知"
              hideLabel
              checked={notifyPush}
              onChange={(e) => {
                setNotifyPush(e.target.checked);
                setSaved(false);
              }}
            />
          </div>
        </div>

        <div className={styles.settingsRow}>
          <div className={styles.settingsInfo}>
            <strong>每週日傍晚寄送下週摘要</strong>
            <Text muted small>
              彙整未來七天行程與未完成準備清單
            </Text>
          </div>
          <div className={styles.inlineEnd}>
            <Switch
              size="sm"
              label="每週日傍晚寄送下週摘要"
              hideLabel
              checked={notifyDigest}
              onChange={(e) => {
                setNotifyDigest(e.target.checked);
                setSaved(false);
              }}
            />
          </div>
        </div>
      </div>

      <div className={styles.settingsFooter}>
        {saved && <Alert tone="success">已儲存偏好設定</Alert>}
        <Button type="button" variant="ghost" size="sm" onClick={resetDefaults}>
          重設
        </Button>
        <Button type="submit" size="sm">
          儲存設定
        </Button>
      </div>
    </Form>
  );
}

/* 4. AuthCardBlock (single self-contained Card per Anti-Slop Rule 7) */
export function AuthCardBlock() {
  const uid = useId();
  const [email, setEmail] = useState("jiahao@family.local");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  const [inviteCode, setInviteCode] = useState("");
  const [inviteSubmitted, setInviteSubmitted] = useState(false);
  const [joined, setJoined] = useState(false);

  const emailError = submitted && !email.includes("@") ? "請輸入有效的電子郵件。" : undefined;
  const passError = submitted && password.length < 6 ? "密碼至少需要 6 個字元。" : undefined;
  const inviteError =
    inviteSubmitted && inviteCode.trim().length < 6 ? "請輸入 6 碼邀請碼。" : undefined;

  return (
    <div className={styles.authWrap}>
      <Card
        variant="elevated"
        padding={20}
        leading={
          <span className={styles.brandMark}>
            <Icon name="family-home" size="sm" />
          </span>
        }
        title="Hearth 帳號"
        subtitle="存取共享行事曆、清單與成員設定"
      >
        <Tabs
          label="登入方式"
          size="sm"
          items={[
            {
              label: "成員登入",
              content: (
                <Form
                  label="成員登入"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setSubmitted(true);
                    setSignedIn(email.includes("@") && password.length >= 6);
                  }}
                >
                  <TextField
                    id={`${uid}-email`}
                    label="電子郵件"
                    type="email"
                    size="sm"
                    value={email}
                    error={emailError}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setSignedIn(false);
                    }}
                  />
                  <TextField
                    id={`${uid}-password`}
                    label="密碼"
                    type="password"
                    size="sm"
                    placeholder="至少 6 個字元"
                    value={password}
                    error={passError}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setSignedIn(false);
                    }}
                  />
                  <div className={styles.authMetaRow}>
                    <Checkbox
                      size="sm"
                      label="保持登入"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    <Text small muted>
                      僅限受邀成員
                    </Text>
                  </div>
                  <Button type="submit" fullWidth size="sm" icon="lock-outline">
                    登入空間
                  </Button>
                  {signedIn && <Alert tone="success">驗證通過，已登入空間</Alert>}
                </Form>
              ),
            },
            {
              label: "邀請碼加入",
              content: (
                <Form
                  label="邀請碼加入"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setInviteSubmitted(true);
                    setJoined(inviteCode.trim().length >= 6);
                  }}
                >
                  <TextField
                    id={`${uid}-invite`}
                    label="邀請碼"
                    size="sm"
                    placeholder="例如：FAM2026"
                    value={inviteCode}
                    error={inviteError}
                    onChange={(e) => {
                      setInviteCode(e.target.value.toUpperCase());
                      setJoined(false);
                    }}
                  />
                  <Button type="submit" fullWidth size="sm" icon="group-outline">
                    驗證並加入
                  </Button>
                  {joined && <Alert tone="success">已加入林家共享空間</Alert>}
                </Form>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
