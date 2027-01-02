"use client";

import dynamic from "next/dynamic";
import { type CSSProperties, useState } from "react";
import { EmptyState } from "../feedback/feedback";
import { Skeleton } from "../feedback/skeleton";
import type { Size } from "../../primitives/base";
import { type ChartKind, type ChartRow, seriesColor } from "./chart-plot";
import styles from "./charts.module.css";

export type Datum = { label: string; value: number | null };

export type SeriesProps = {
  title: string;
  hideTitle?: boolean;
  size?: Size;
  unit?: string;
  formatValue?: (value: number) => string;
  data: readonly Datum[];
};

export type ComparisonProps = Omit<SeriesProps, "data"> & {
  series: readonly [string, string];
  data: readonly (Datum & { comparison: number | null })[];
};

const ChartPlot = dynamic(() => import("./chart-plot"), {
  ssr: false,
  loading: () => <Skeleton label="正在載入圖表" variant="chart" fill />,
});

function validNonNegative(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function validFinite(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

type UnifiedChartProps = {
  kind: ChartKind;
  title: string;
  hideTitle?: boolean;
  data: readonly ChartRow[];
  formatValue?: SeriesProps["formatValue"];
  series?: readonly [string, string];
  unit?: string;
  size?: Size;
};

function UnifiedChart({
  kind,
  title,
  hideTitle,
  data,
  series,
  unit = "",
  formatValue,
  size = "md",
}: UnifiedChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [activeSeries, setActiveSeries] = useState<0 | 1 | null>(null);

  const isPolarSlices =
    kind === "pie" || kind === "donut" || kind === "rings" || kind === "gauge";
  const isSplitLayout = kind === "donut" || kind === "pie" || kind === "rings";
  const hasCenterReadout = kind === "donut" || kind === "rings" || kind === "gauge";

  const hasAnyValid = data.some((row) =>
    kind === "diverging"
      ? validFinite(row.value)
      : validNonNegative(row.value) || validNonNegative(row.comparison),
  );
  const allPolarComplete =
    data.length > 0 && data.every((row) => validNonNegative(row.value));
  const polarTotal = allPolarComplete
    ? data.reduce((sum, row) => sum + (row.value ?? 0), 0)
    : NaN;

  const missing =
    !data.length ||
    !hasAnyValid ||
    ((kind === "pie" || kind === "gauge") && (!allPolarComplete || !polarTotal));

  const hoveredItem =
    activeIndex !== null && data[activeIndex] ? data[activeIndex] : null;
  const hoveredShare =
    hoveredItem &&
    validNonNegative(hoveredItem.value) &&
    Number.isFinite(polarTotal) &&
    polarTotal > 0
      ? Math.round((hoveredItem.value / polarTotal) * 100)
      : null;

  const displayValue = (value: number) =>
    `${formatValue?.(value) ?? value.toLocaleString("zh-TW")}${unit}`;
  const centerPrimary = hoveredItem
    ? validNonNegative(hoveredItem.value)
      ? displayValue(hoveredItem.value)
      : "—"
    : Number.isFinite(polarTotal) && polarTotal > 0
      ? displayValue(polarTotal)
      : "—";

  const centerSecondary = hoveredItem ? hoveredItem.label : "合計";
  const centerShare = hoveredItem && hoveredShare !== null ? `${hoveredShare}%` : null;

  const maxRing = data.reduce(
    (max, row) => (validNonNegative(row.value) ? Math.max(max, row.value) : max),
    1,
  );

  const hbarStyle =
    kind === "bar" || kind === "hbar"
      ? ({
          "--hbar-height": `${Math.max(156, data.length * 32 + 34)}px`,
        } as CSSProperties)
      : undefined;

  return (
    <figure
      className={styles.chart}
      data-size={size}
      data-kind={kind}
      data-layout={isSplitLayout && !missing ? "split" : undefined}
      style={hbarStyle}
    >
      <figcaption className={hideTitle ? styles.srOnly : undefined}>{title}</figcaption>

      {!data.length ? (
        <EmptyState icon="area-chart-outline" message="尚無可繪製的資料。" />
      ) : missing ? (
        <span className={styles.empty}>—</span>
      ) : (
        <div className={styles.body}>
          <div className={styles.canvasWrap}>
            <ChartPlot
              kind={kind}
              title={title}
              data={data}
              series={series}
              unit={unit}
              formatValue={formatValue}
              activeIndex={activeIndex}
              onActiveIndexChange={setActiveIndex}
              activeSeries={activeSeries}
            />
            {hasCenterReadout && (
              <div
                className={styles.center}
                data-align={kind === "gauge" ? "bottom" : undefined}
                aria-hidden="true"
              >
                <div
                  key={hoveredItem ? hoveredItem.label : "total"}
                  className={styles.centerReadout}
                >
                  <strong className={styles.centerValue}>{centerPrimary}</strong>
                  <span className={styles.centerLabel}>{centerSecondary}</span>
                  {centerShare && (
                    <span className={styles.centerShare}>{centerShare}</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {isPolarSlices && (
            <ul
              className={styles.legendList}
              aria-label={`${title}項目`}
              onMouseLeave={() => setActiveIndex(null)}
            >
              {data.map((row, index) => {
                const isActive = activeIndex === index;
                const isDimmed = activeIndex !== null && activeIndex !== index;
                const val = validNonNegative(row.value) ? row.value : null;
                const share =
                  val !== null && Number.isFinite(polarTotal) && polarTotal > 0
                    ? Math.round((val / polarTotal) * 100)
                    : null;
                const progressWidth =
                  val !== null && maxRing > 0 ? Math.round((val / maxRing) * 100) : 0;
                const color = seriesColor(index);

                return (
                  <li key={row.label}>
                    <button
                      type="button"
                      className={styles.legendRow}
                      data-active={isActive || undefined}
                      data-dimmed={isDimmed || undefined}
                      aria-pressed={isActive}
                      onMouseEnter={() => setActiveIndex(index)}
                      onFocus={() => setActiveIndex(index)}
                      onBlur={() => setActiveIndex(null)}
                      onClick={() =>
                        setActiveIndex((prev) => (prev === index ? null : index))
                      }
                    >
                      <span className={styles.legendRowHead}>
                        <span
                          className={styles.swatch}
                          style={{ background: color }}
                          aria-hidden="true"
                        />
                        <span className={styles.legendName}>{row.label}</span>
                        <span className={styles.legendNum}>
                          <b>{val === null ? "—" : displayValue(val)}</b>
                          {share !== null && (
                            <span className={styles.legendShare}>{share}%</span>
                          )}
                        </span>
                      </span>
                      {kind === "rings" && (
                        <span className={styles.legendTrack} aria-hidden="true">
                          <span
                            className={styles.legendFill}
                            style={{ width: `${progressWidth}%`, background: color }}
                          />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {series && !missing && (
        <div
          className={styles.legend}
          onPointerLeave={() => setActiveSeries(null)}
        >
          {series.map((name, index) => {
            const idx = index as 0 | 1;
            const isActive = activeSeries === idx;
            const isDimmed = activeSeries !== null && activeSeries !== idx;
            return (
              <button
                key={name}
                type="button"
                className={styles.legendBtn}
                data-active={isActive || undefined}
                data-dimmed={isDimmed || undefined}
                aria-pressed={isActive}
                onMouseEnter={() => setActiveSeries(idx)}
                onFocus={() => setActiveSeries(idx)}
                onBlur={() => setActiveSeries(null)}
                onClick={() =>
                  setActiveSeries((prev) => (prev === idx ? null : idx))
                }
              >
                <span
                  className={styles.swatch}
                  style={{ background: seriesColor(idx) }}
                  aria-hidden="true"
                />
                <span>{name}</span>
              </button>
            );
          })}
        </div>
      )}

      {!isPolarSlices && !missing && (
        <ul className={styles.srOnly}>
          {data.map(({ label, value, comparison }) => (
            <li key={label}>
              {label} {series?.[0] ?? ""} {value === null ? "—" : displayValue(value)}
              {series &&
                `，${series[1]} ${comparison == null ? "—" : displayValue(comparison)}`}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

export function RadialChart({
  title,
  value,
  max,
  size = "md",
}: {
  title: string;
  value: number | null;
  max: number;
  size?: Size;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const valid =
    validNonNegative(value) &&
    validNonNegative(max) &&
    max > 0 &&
    value <= max;
  const pct = valid ? Math.round((value / max) * 100) : null;

  return (
    <figure className={styles.chart} data-size={size} data-kind="radial">
      <figcaption>{title}</figcaption>
      {!valid ? (
        <span className={styles.empty}>—</span>
      ) : (
        <div className={styles.canvasWrap}>
          <ChartPlot
            kind="radial"
            title={title}
            data={[{ label: title, value }]}
            radialMax={max}
            activeIndex={activeIndex}
            onActiveIndexChange={setActiveIndex}
            activeSeries={null}
          />
          <div className={styles.center} aria-hidden="true">
            <strong className={styles.centerValue}>{pct}%</strong>
            <span className={styles.centerLabel}>
              {value} / {max}
            </span>
          </div>
        </div>
      )}
    </figure>
  );
}

export function LineChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="line" />;
}
export function AreaChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="area" />;
}
export function BarChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="bar" />;
}
export function DonutChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="donut" />;
}
export function ColumnChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="column" />;
}
export function HorizontalBarChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="hbar" />;
}
export function GroupedBarChart(props: ComparisonProps) {
  return <UnifiedChart {...props} kind="group" />;
}
export function StackedBarChart(props: ComparisonProps) {
  return <UnifiedChart {...props} kind="stack" />;
}
export function DivergingBarChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="diverging" />;
}
export function MultiLineChart(props: ComparisonProps) {
  return <UnifiedChart {...props} kind="multi" />;
}
export function StepLineChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="step" />;
}
export function StackedAreaChart(props: ComparisonProps) {
  return <UnifiedChart {...props} kind="layer" />;
}
export function StepAreaChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="stair" />;
}
export function ComposedChart(props: ComparisonProps) {
  return <UnifiedChart {...props} kind="mixed" />;
}
export type MiniChartVariant = "line" | "area" | "bar";

const MINI_KIND: Record<MiniChartVariant, ChartKind> = {
  line: "mini-line",
  area: "mini-area",
  bar: "mini-bar",
};

export function MiniChart({
  label,
  data,
  variant = "line",
  unit = "",
  formatValue,
}: {
  label: string;
  data: readonly Datum[];
  variant?: MiniChartVariant;
  unit?: string;
  formatValue?: (value: number) => string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const hasAnyValid = data.some((row) => validFinite(row.value));
  if (!data.length || !hasAnyValid) return null;

  return (
    <div className={styles.miniWrap}>
      <ChartPlot
        kind={MINI_KIND[variant]}
        title={label}
        data={data}
        unit={unit}
        formatValue={formatValue}
        activeIndex={activeIndex}
        onActiveIndexChange={setActiveIndex}
        activeSeries={null}
      />
      <ul className={styles.srOnly}>
        {data.map(({ label: itemLabel, value }) => (
          <li key={itemLabel}>
            {itemLabel} {value === null ? "—" : `${formatValue?.(value) ?? value}${unit}`}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sparkline(props: SeriesProps) {
  return <UnifiedChart {...props} kind="spark" />;
}
export function PieChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="pie" />;
}
export function RadarChart(props: SeriesProps | ComparisonProps) {
  return <UnifiedChart {...props} kind="radar" />;
}
export function ScatterChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="scatter" />;
}
export function RingChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="rings" />;
}
export function RadialGaugeChart(props: SeriesProps) {
  return <UnifiedChart {...props} kind="gauge" />;
}
