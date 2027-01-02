"use client";

import { useEffect, useRef, useState } from "react";
import { Badge, Button, Text } from "../primitives/base";
import { TextField } from "../primitives/fields";
import { Stack } from "../composites/layout/layout";
import styles from "./guide.module.css";

const swatches = [
  ["accent-primary", "品牌"],
  ["action", "主要操作"],
  ["on-action", "藍底前景"],
  ["on-accent", "橙底前景"],
  ["focus", "焦點"],
  ["bg", "背景"],
  ["surface", "表面"],
  ["surface-subtle", "欄位底色"],
  ["field-hover", "欄位移入"],
  ["popup", "選單底色"],
  ["line", "分隔線"],
  ["text", "文字"],
  ["text-muted", "輔助文字"],
  ["control-border", "控制項邊界"],
  ["action-edge", "主要邊界"],
  ["success", "成功"],
  ["warning", "警告"],
  ["danger", "錯誤"],
  ["accent-primary-text", "連結文字"],
  ["success-solid", "核准"],
  ["warning-solid", "還原"],
  ["danger-solid", "確認刪除"],
  ["switch-off", "關閉"],
  ["segment-track", "分段軌道"],
  ["segment-selected", "已選取"],
  ["skeleton", "載入骨架"],
];

const typography = [
  ["title", "行事曆", "頁面標題", "32 / 40", "700"],
  ["section", "每週行程", "區塊標題", "20 / 28", "600–700"],
  ["body", "週末一起去公園散步。", "正文", "16 / 25.6", "400"],
  ["control", "新增行程", "中型元件", "14 / 21", "500–600"],
  ["small", "僅限成員", "輔助文字", "14 / 22.4", "400"],
  ["mono", "2026-12-13", "程式碼", "14 / 22.4", "400"],
];

const intents = [
  ["info", "儲存"], ["success", "核准"], ["warning", "還原"],
  ["danger", "刪除"], ["neutral", "次要操作"],
] as const;

function luminance(rgb: Uint8ClampedArray) {
  const [r, g, b] = Array.from(rgb, (value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

function Palette() {
  const list = useRef<HTMLDivElement>(null);
  const [ratios, setRatios] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [status, setStatus] = useState("");
  useEffect(() => {
    const root = list.current;
    if (!root) return;
    const update = () => {
      const canvas = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true });
      if (!canvas) return;
      const sample = (color: string) => {
        // Canvas premultiplies translucent pixels. Keep the CSS channels intact
        // so copying a subtle divider does not alter its underlying color.
        if (color.startsWith("rgba(")) {
          const [r, g, b, a] = color.slice(5, -1).split(",").map(Number);
          return new Uint8ClampedArray([r, g, b, Math.round(a * 255)]);
        }
        canvas.clearRect(0, 0, 1, 1);
        canvas.fillStyle = color;
        canvas.fillRect(0, 0, 1, 1);
        return canvas.getImageData(0, 0, 1, 1).data;
      };
      setRatios(Array.from(root.querySelectorAll("[data-tone]"), (item) => {
        const style = getComputedStyle(item);
        const a = luminance(sample(style.color));
        const b = luminance(sample(style.backgroundColor));
        return ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2);
      }));
      setCodes(Array.from(root.querySelectorAll("i"), (node) => {
        const rgba = sample(getComputedStyle(node).backgroundColor);
        const channels = rgba[3] === 255 ? rgba.slice(0, 3) : rgba;
        return `#${Array.from(channels, (x) => x.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
      }));
    };
    update();
    const media = matchMedia("(prefers-color-scheme: dark)");
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, []);
  return (
    <div ref={list}>
      <div className={styles.tones}>
        {intents.map(([tone, label], index) => (
          <div key={tone}>
            <span data-tone={tone}>{label}</span>
            <span>{ratios[index] ? `${ratios[index]}:1` : "—"}</span>
          </div>
        ))}
      </div>
      <div className={styles.palette}>
        {swatches.map(([token, label], index) => (
          <button
            type="button"
            key={token}
            aria-label={`複製${label}色碼 ${codes[index] ?? ""}`}
            disabled={!codes[index]}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(codes[index]);
                setStatus(`已複製 ${codes[index]}`);
              } catch {
                setStatus(`色碼為 ${codes[index]}`);
              }
            }}
          >
            <i style={{ backgroundColor: `var(--color-${token})` }} />
            <span>{label}</span>
            <code>{codes[index] ?? "—"}</code>
          </button>
        ))}
      </div>
      <span role="status">{status}</span>
    </div>
  );
}

function TypeScale() {
  return (
    <Stack gap={16}>
      <Text small muted>
        Noto Sans TC Variable，備援使用微軟正黑體與系統無襯線。程式碼使用 Cascadia Mono 或
        Consolas。
      </Text>
      <div className={styles.type}>
        <div>
          <span>用途</span>
          <span>字樣</span>
          <span>字級 / 行高 (px)</span>
          <span>字重</span>
        </div>
        {typography.map(([role, sample, label, metrics, weight]) => (
          <div key={role}>
            <span>{label}</span>
            <span data-type={role}>{sample}</span>
            <span>{metrics}</span>
            <span>{weight}</span>
          </div>
        ))}
      </div>
    </Stack>
  );
}

const rules = {
  layout: [
    ["內容寬度", "不設最大寬度，隨視窗延展"],
    ["頁面外距 Margin", "左右 16–32 px，區塊之間 24–48 px"],
    ["內距 Padding", "預覽左右 20 px，窄螢幕 16 px。控制項左右 8 / 12 / 16 px"],
    ["間距 Gap", "標籤到欄位 6 px，欄位之間 16 px"],
    ["側欄", "≤ 768 px 使用抽屜，769–1024 px 寬 176 px，之後寬 208 px"],
    ["網格", "960 px 起可並排兩欄，窄螢幕依閱讀順序排列"],
    ["對齊", "文字靠左，比較數值靠右，數字等寬"],
  ],
  controls: [
    ["小型 sm", "14 px 字，30 px 高，左右 8 px"],
    ["中型 md", "14 px 字，36 px 高，左右 12 px"],
    ["大型 lg", "16 px 字，44 px 高，左右 16 px"],
    ["窄螢幕", "按鈕高度 34 / 40 / 46 px，輸入框高度 38 / 44 / 48 px"],
    ["觸控", "一般目標至少 44 × 44 px，月曆依可用寬度調整"],
    ["圖示", "Material Symbols Rounded，18 / 20 px。純圖示操作須提供名稱"],
    ["表單", "欄位以中性底色區分，選單以陰影分層，兩者皆無常駐外框"],
    ["單選與滑桿", "選中時藍環白心，滑桿軌道 8 px，把手直徑 18 px"],
    ["層級", "一般內容、通知、對話框、選單與提示依序疊放"],
  ],
  behavior: [
    ["滑過與按壓", "140 ms，按鈕依狀態變色，減少動態時停用位移"],
    ["切換與位移", "220 ms，切換把手、分段底色與抽屜同步位置"],
    ["拖曳", "把手即時跟隨指標，鍵盤微調採 140 ms 位移"],
    ["減少動態", "依裝置偏好關閉過場，保留選取和焦點標示"],
    ["鍵盤", "Tab 移動，方向鍵切換選項，Enter 確認，Esc 關閉並返回觸發處"],
    ["焦點", "橙色 2 px 外框，預設外距 3 px"],
    ["驗證", "標籤常駐，送出後聚焦第一個錯誤欄位"],
    ["表單操作", "取消在確認之前。刪除靠左，確認時顯示要刪除的項目"],
    ["資料", "缺值顯示 —，確認為零才顯示 0。狀態同時使用文字"],
    ["日期與時間", "繁體中文，日期年 / 月 / 日，時間採 24 小時制"],
  ],
};

function Rules({ rows }: { rows: string[][] }) {
  return (
    <dl className={styles.rules}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DesignGuide({
  topic,
}: {
  topic: "palette" | "type" | "space" | "controls" | "states" | "behavior";
}) {
  const [on, setOn] = useState(true);
  const [title, setTitle] = useState("");
  switch (topic) {
    case "palette":
      return <Palette />;
    case "type":
      return <TypeScale />;
    case "space":
      return (
        <Stack gap={24}>
          <div className={styles.scale}>
            {[4, 8, 12, 16, 24, 32, 48, 64].map((n) => (
              <span key={n}>
                <i style={{ height: `var(--space-${n / 4})` }} />
                {n}
              </span>
            ))}
          </div>
          <Rules rows={rules.layout} />
        </Stack>
      );
    case "controls":
      return (
        <Stack gap={24}>
          <div className={styles.corners}>
            {[
              ["control", "8 px"],
              ["panel", "12 px"],
              ["round", "全圓角"],
            ].map(([key, name]) => (
              <span key={key} style={{ borderRadius: `var(--radius-${key})` }}>
                {name}
              </span>
            ))}
          </div>
          <Rules rows={rules.controls} />
        </Stack>
      );
    case "states":
      return (
        <Stack gap={16}>
          <Stack direction="row" gap={12}>
            <Button variant="outline" aria-pressed={on} onClick={() => setOn(!on)}>
              {on ? "已選取" : "可選取"}
            </Button>
            <Button disabled>已停用</Button>
            <Badge tone="success">成功</Badge>
            <Badge tone="warning">注意</Badge>
            <Badge tone="danger">錯誤</Badge>
          </Stack>
          <TextField
            label="行程名稱"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={!title.trim() ? "請輸入行程名稱。" : undefined}
          />
        </Stack>
      );
    case "behavior":
      return <Rules rows={rules.behavior} />;
  }
}
