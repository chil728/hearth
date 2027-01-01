"use client";

// Unified Recharts plot engine inspired by shadcn.io/charts interactions,
// keeping flat neutral surfaces compliant with anti-slop-ai.md.
import { useEffect, useId, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Sector,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BarShapeProps } from "recharts/types/cartesian/Bar";
import type { PieSectorShapeProps } from "recharts/types/polar/Pie";
import type { Datum } from "./charts";
import { ChartTooltip } from "../../primitives/tooltip";
import styles from "./charts.module.css";

export type ChartKind =
  | "line"
  | "area"
  | "bar"
  | "column"
  | "hbar"
  | "group"
  | "stack"
  | "diverging"
  | "multi"
  | "step"
  | "layer"
  | "stair"
  | "mixed"
  | "spark"
  | "pie"
  | "donut"
  | "radar"
  | "scatter"
  | "rings"
  | "gauge"
  | "radial"
  | "mini-line"
  | "mini-area"
  | "mini-bar";

export type ChartRow = Datum & { comparison?: number | null };

export type ChartPlotProps = {
  kind: ChartKind;
  title: string;
  data: readonly ChartRow[];
  series?: readonly [string, string];
  unit?: string;
  activeIndex: number | null;
  onActiveIndexChange: (index: number | null) => void;
  activeSeries: 0 | 1 | null;
  radialMax?: number;
  formatValue?: (value: number) => string;
};

const PALETTE = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
] as const;

export function seriesColor(index: number) {
  return PALETTE[index % PALETTE.length];
}

const DIMMED_OPACITY = 0.25;
const primary = PALETTE[0];
const secondary = PALETTE[1];

const AXIS_TICK = { fill: "var(--color-text-muted)", fontSize: 12 };
const BASE_AXIS = {
  tickLine: false,
  axisLine: false,
  tickMargin: 6,
  tick: AXIS_TICK,
};
const COMMON_MARGIN = { left: 4, right: 12, top: 16, bottom: 8 };
const CURVE_MARGIN = { left: 10, right: 16, top: 14, bottom: 8 };

function useAnimate() {
  const [animate, setAnimate] = useState(false);
  useEffect(() => {
    setAnimate(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  return animate;
}

function parseIndex(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isInteger(raw) && raw >= 0) return raw;
  if (typeof raw === "string" && /^\d+$/.test(raw)) return Number(raw);
  return null;
}

function validNumber(v: number | null | undefined): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** Custom X-axis tick with high-contrast inverted pill on active hover (shadcn.io style),
 *  using deterministic even thinning on dense series so ticks never collide and pills always align. */
function PillTick({
  x = 0,
  y = 0,
  payload,
  index,
  activeIndex,
  total,
  plotWidth,
}: {
  x?: number | string;
  y?: number | string;
  payload?: { value?: string | number };
  index?: number;
  activeIndex: number | null;
  total: number;
  plotWidth: number;
}) {
  const text = String(payload?.value ?? "");
  const capacity = Math.max(2, Math.floor((plotWidth - 96) / 48));
  const stride = Math.ceil(total / capacity);
  const dense = stride > 1;
  const idx = typeof index === "number" ? index : -1;
  const isActive = activeIndex !== null && idx === activeIndex;

  if (isActive) {
    const width = Math.max(36, text.length * 8 + 16);
    const center = Math.max(width / 2, Math.min(Number(x), plotWidth - width / 2));
    return (
      <g transform={`translate(${center},${y})`} className={styles.tickGroup}>
        <g className={styles.pillEnter}>
          <rect
            x={-width / 2}
            y={0}
            width={width}
            height={20}
            rx={10}
            fill="var(--color-text)"
          />
          <text
            x={0}
            y={10}
            dominantBaseline="central"
            textAnchor="middle"
            fill="var(--color-bg)"
            fontSize={11}
            fontWeight={600}
          >
            {text}
          </text>
        </g>
      </g>
    );
  }

  const isThinned = dense && idx >= 0 && idx % stride !== 0;
  if (isThinned) return null;

  const isNeighborHidden =
    dense && activeIndex !== null && idx >= 0 && Math.abs(idx - activeIndex) < stride;

  return (
    <g
      transform={`translate(${x},${y})`}
      className={styles.tickGroup}
      style={{ opacity: isNeighborHidden ? 0 : 1 }}
    >
      <text
        x={0}
        y={10}
        dominantBaseline="central"
        textAnchor="middle"
        fill="var(--color-text-muted)"
        fontSize={12}
      >
        {text}
      </text>
    </g>
  );
}

/** Compact active dot for embedded stat card mini charts */
function MiniActiveDot({
  cx,
  cy,
  color,
}: {
  cx?: number;
  cy?: number;
  color: string;
}) {
  if (cx === undefined || cy === undefined) return null;
  return (
    <g pointerEvents="none">
      <circle cx={cx} cy={cy} r={6} fill={color} fillOpacity={0.22} />
      <circle
        cx={cx}
        cy={cy}
        r={3}
        fill={color}
        stroke="var(--color-surface-subtle)"
        strokeWidth={1.5}
      />
    </g>
  );
}

/** Dual-ring active dot for Line / Area / Composed charts (shadcn.io style, flat & crisp) */
function DualRingDot({
  cx,
  cy,
  color,
}: {
  cx?: number;
  cy?: number;
  color: string;
}) {
  if (cx === undefined || cy === undefined) return null;
  return (
    <g pointerEvents="none">
      <circle cx={cx} cy={cy} r={8} fill={color} fillOpacity={0.22} />
      <circle
        cx={cx}
        cy={cy}
        r={4}
        fill={color}
        stroke="var(--color-surface)"
        strokeWidth={1.5}
      />
    </g>
  );
}

export default function ChartPlot({
  kind,
  title,
  data,
  series,
  unit = "",
  activeIndex,
  onActiveIndexChange,
  activeSeries,
  radialMax,
  formatValue,
}: ChartPlotProps) {
  const uid = useId().replaceAll(":", "");
  const animate = useAnimate();
  const [plotWidth, setPlotWidth] = useState(480);
  const anim = {
    isAnimationActive: animate,
    animationDuration: 320,
    animationEasing: "ease-out" as const,
  };

  const primaryName = series?.[0] ?? "數值";
  const secondaryName = series?.[1];

  const isPolar =
    kind === "pie" ||
    kind === "donut" ||
    kind === "rings" ||
    kind === "gauge" ||
    kind === "radial";
  const isBarLike =
    kind === "bar" ||
    kind === "hbar" ||
    kind === "column" ||
    kind === "group" ||
    kind === "stack" ||
    kind === "diverging";

  const rows: (ChartRow & { fill?: string })[] = data.map((row, index) => {
    if (kind === "diverging") {
      return {
        ...row,
        fill: validNumber(row.value) && row.value < 0 ? secondary : primary,
      };
    }
    if (kind === "pie" || kind === "donut" || kind === "rings" || kind === "gauge") {
      return { ...row, fill: seriesColor(index) };
    }
    if (kind === "radial") {
      return { ...row, fill: primary };
    }
    return { ...row };
  });

  const allPolarValid =
    rows.length > 0 && rows.every((r) => validNumber(r.value) && r.value >= 0);
  const polarTotal = allPolarValid
    ? rows.reduce((sum, r) => sum + (r.value ?? 0), 0)
    : NaN;

  const longestLabel = rows.reduce((max, row) => Math.max(max, row.label.length), 2);
  const hbarLabelWidth = Math.min(96, Math.max(58, longestLabel * 13 + 14));

  const lineCursor = {
    stroke: "var(--color-line-strong)",
    strokeWidth: 1,
    strokeDasharray: "3 3",
  };

  function tooltipValue(value: number | null) {
    if (value === null) return "—";
    return `${formatValue?.(value) ?? value.toLocaleString("zh-TW")}${unit}`;
  }

  const tooltip = (
    <Tooltip
      isAnimationActive={false}
      position={{ x: 0, y: 0 }}
      cursor={isPolar || kind === "radar" || isBarLike ? false : lineCursor}
      filterNull={false}
      content={({ active, payload, label, coordinate }) => {
        if (!active || !payload?.length) return null;
        const firstRow = payload[0]?.payload as (ChartRow & { fill?: string }) | undefined;
        const heading = firstRow?.label ?? label;
        const entries = kind === "scatter" ? payload.slice(0, 1) : payload;
        return (
          <ChartTooltip x={coordinate?.x} y={coordinate?.y}>
            <div className={styles.tooltip} role="status">
              {heading && <div className={styles.tooltipHead}>{heading}</div>}
              <div className={styles.tooltipRows}>
                {entries.map((entry, idx) => {
                  const rawVal =
                    kind === "scatter" || kind === "rings" || kind === "gauge" || kind === "radial"
                      ? firstRow?.value
                      : entry.value;
                  const numericVal =
                    typeof rawVal === "number" && Number.isFinite(rawVal) ? rawVal : null;
                  const swatchColor =
                    (isPolar ? firstRow?.fill : undefined) ??
                    (typeof entry.color === "string" ? entry.color : undefined) ??
                    (idx === 1 ? secondary : primary);
                  const rowName = isPolar
                    ? firstRow?.label ?? primaryName
                    : series
                      ? String(entry.name ?? (idx === 1 ? secondaryName : primaryName))
                      : primaryName;
                  const share =
                    isPolar &&
                    kind !== "radial" &&
                    numericVal !== null &&
                    Number.isFinite(polarTotal) &&
                    polarTotal > 0
                      ? Math.round((numericVal / polarTotal) * 100)
                      : null;

                  return (
                    <div
                      className={styles.tooltipRow}
                      key={`${String(entry.dataKey ?? "row")}-${rowName}`}
                    >
                      <span
                        className={styles.swatch}
                        style={{ background: swatchColor }}
                        aria-hidden="true"
                      />
                      <span className={styles.tooltipLabel}>{rowName}</span>
                      <span className={styles.tooltipValue}>
                        {tooltipValue(numericVal)}
                        {share !== null && (
                          <span className={styles.tooltipShare}>{share}%</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </ChartTooltip>
        );
      }}
    />
  );

  const miniTooltip = (
    <Tooltip
      isAnimationActive={false}
      position={{ x: 0, y: 0 }}
      cursor={kind === "mini-bar" ? false : lineCursor}
      filterNull={false}
      content={({ active, payload, label, coordinate }) => {
        if (!active || !payload?.length) return null;
        const firstRow = payload[0]?.payload as ChartRow | undefined;
        const heading = firstRow?.label ?? label;
        const rawVal = payload[0]?.value;
        const numericVal =
          typeof rawVal === "number" && Number.isFinite(rawVal) ? rawVal : null;
        return (
          <ChartTooltip x={coordinate?.x}>
            <div className={styles.miniTooltip} role="status">
              <span
                className={styles.miniSwatch}
                style={{ background: primary }}
                aria-hidden="true"
              />
              {heading && <span className={styles.miniTooltipLabel}>{heading}</span>}
              <span className={styles.miniTooltipValue}>
                {tooltipValue(numericVal)}
              </span>
            </div>
          </ChartTooltip>
        );
      }}
    />
  );

  const cartesianEvents = {
    onMouseMove: (state: { activeTooltipIndex?: unknown }) => {
      const idx = parseIndex(state?.activeTooltipIndex);
      if (idx !== activeIndex) onActiveIndexChange(idx);
    },
    onMouseLeave: () => {
      if (activeIndex !== null) onActiveIndexChange(null);
    },
  };

  const grid = (
    <CartesianGrid vertical={false} stroke="var(--color-line)" strokeDasharray="3 4" />
  );
  const pillXAxis = (
    <XAxis
      {...BASE_AXIS}
      dataKey="label"
      height={34}
      interval={0}
      padding={isBarLike ? { left: 6, right: 6 } : { left: 18, right: 18 }}
      tick={(tickProps) => (
        <PillTick {...tickProps} activeIndex={activeIndex} total={rows.length} plotWidth={plotWidth} />
      )}
    />
  );
  const yAxis = <YAxis {...BASE_AXIS} width={48} tickCount={4} />;
  const labelProps = { "aria-label": title };

  const primarySeriesDimmed = activeSeries === 1;
  const secondarySeriesDimmed = activeSeries === 0;

  function renderBarShape(seriesIdx: 0 | 1, orientation: "vertical" | "horizontal") {
    const isSeriesDimmed = activeSeries !== null && activeSeries !== seriesIdx;
    return (props: BarShapeProps) => {
      const idx = props.index;
      const isRowDimmed = activeIndex !== null && idx !== activeIndex;
      const dimmed = isSeriesDimmed || isRowDimmed;
      const isActiveBar = activeIndex !== null && idx === activeIndex && !isSeriesDimmed;
      const x = typeof props.x === "number" ? props.x : 0;
      const y = typeof props.y === "number" ? props.y : 0;
      const width = typeof props.width === "number" ? props.width : 0;
      const height = typeof props.height === "number" ? props.height : 0;
      const fill = typeof props.fill === "string" ? props.fill : primary;
      const showTopDot =
        isActiveBar &&
        orientation === "vertical" &&
        kind !== "stack" &&
        kind !== "diverging" &&
        Math.abs(height) > 2;

      return (
        <g>
          <Rectangle
            {...props}
            fillOpacity={dimmed ? DIMMED_OPACITY : 1}
          />
          {showTopDot && (
            <circle
              className={styles.barDot}
              cx={x + width / 2}
              cy={Math.max(5, Math.min(y, y + height) - 7)}
              r={2.75}
              fill={fill}
            />
          )}
        </g>
      );
    };
  }

  /** Smooth CSS-scaled polar slice so hover expansion animates smoothly without snapping */
  function renderPolarSlice(scaleActive: number) {
    return (props: PieSectorShapeProps) => {
      const idx = props.index;
      const isActive = activeIndex !== null && idx === activeIndex;
      const isDimmed = activeIndex !== null && idx !== activeIndex;
      const cx = typeof props.cx === "number" ? props.cx : 0;
      const cy = typeof props.cy === "number" ? props.cy : 0;
      return (
        <Sector
          {...props}
          className={styles.slice}
          fillOpacity={isDimmed ? DIMMED_OPACITY : 1}
          style={{
            transformOrigin: `${cx}px ${cy}px`,
            transform: isActive ? `scale(${scaleActive})` : "scale(1)",
          }}
        />
      );
    };
  }

  function body() {
    switch (kind) {
      case "mini-line":
      case "mini-area":
      case "mini-bar": {
        const validVals = rows.map((r) => r.value).filter(validNumber);
        const minVal = validVals.length ? Math.min(...validVals) : 0;
        const maxVal = validVals.length ? Math.max(...validVals) : 1;
        const span = maxVal - minVal;
        const pad = span > 0 ? span * 0.18 : Math.max(1, Math.abs(maxVal) * 0.2);

        if (kind === "mini-bar") {
          return (
            <BarChart
              accessibilityLayer
              {...labelProps}
              {...cartesianEvents}
              data={rows}
              margin={{ left: 2, right: 2, top: 6, bottom: 2 }}
              barCategoryGap="24%"
            >
              <XAxis dataKey="label" hide />
              <YAxis hide domain={[0, maxVal > 0 ? maxVal * 1.12 : 1]} />
              {miniTooltip}
              <Bar
                name={primaryName}
                dataKey="value"
                fill={primary}
                radius={[2.5, 2.5, 0, 0]}
                shape={(props: BarShapeProps) => {
                  const isActive = activeIndex !== null && props.index === activeIndex;
                  const isDimmed = activeIndex !== null && props.index !== activeIndex;
                  return (
                    <Rectangle
                      {...props}
                      fillOpacity={isActive ? 1 : isDimmed ? DIMMED_OPACITY : 0.78}
                    />
                  );
                }}
                {...anim}
              />
            </BarChart>
          );
        }

        if (kind === "mini-area") {
          return (
            <AreaChart
              accessibilityLayer
              {...labelProps}
              {...cartesianEvents}
              data={rows}
              margin={{ left: 6, right: 6, top: 8, bottom: 2 }}
            >
              <XAxis dataKey="label" hide />
              <YAxis hide domain={[minVal - pad, maxVal + pad]} />
              {miniTooltip}
              <Area
                name={primaryName}
                dataKey="value"
                type="monotone"
                baseValue="dataMin"
                fill="var(--color-chart-area)"
                fillOpacity={1}
                stroke={primary}
                strokeWidth={1.75}
                connectNulls={false}
                dot={false}
                activeDot={(p) => <MiniActiveDot cx={p.cx} cy={p.cy} color={primary} />}
                {...anim}
              />
            </AreaChart>
          );
        }

        return (
          <LineChart
            accessibilityLayer
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            margin={{ left: 6, right: 6, top: 8, bottom: 4 }}
          >
            <XAxis dataKey="label" hide />
            <YAxis hide domain={[minVal - pad, maxVal + pad]} />
            {miniTooltip}
            <Line
              name={primaryName}
              dataKey="value"
              type="monotone"
              stroke={primary}
              strokeWidth={1.75}
              connectNulls={false}
              dot={false}
              activeDot={(p) => <MiniActiveDot cx={p.cx} cy={p.cy} color={primary} />}
              {...anim}
            />
          </LineChart>
        );
      }

      case "pie":
      case "donut": {
        const isDonut = kind === "donut";
        return (
          <PieChart accessibilityLayer {...labelProps}>
            {/* Pie has no center readout so show tooltip; Donut updates live center + legend without occluding center */}
            {!isDonut && tooltip}
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              innerRadius={isDonut ? "62%" : "0%"}
              outerRadius="84%"
              paddingAngle={rows.length > 1 ? 2 : 0}
              cornerRadius={isDonut ? 4 : 3}
              stroke="var(--color-surface)"
              strokeWidth={2}
              shape={renderPolarSlice(1.045)}
              onMouseEnter={(_, idx) => onActiveIndexChange(idx)}
              onMouseLeave={() => onActiveIndexChange(null)}
              {...anim}
            />
          </PieChart>
        );
      }

      case "gauge":
        return (
          <PieChart accessibilityLayer {...labelProps}>
            {/* Gauge updates live bottom-center readout + interactive legend without floating tooltip occlusion */}
            <Pie
              data={rows}
              dataKey="value"
              nameKey="label"
              startAngle={180}
              endAngle={0}
              cy="82%"
              innerRadius="64%"
              outerRadius="90%"
              paddingAngle={rows.length > 1 ? 2 : 0}
              cornerRadius={5}
              stroke="var(--color-surface)"
              strokeWidth={2}
              shape={renderPolarSlice(1.035)}
              onMouseEnter={(_, idx) => onActiveIndexChange(idx)}
              onMouseLeave={() => onActiveIndexChange(null)}
              {...anim}
            />
          </PieChart>
        );

      case "radial": {
        const val = validNumber(rows[0]?.value) ? rows[0].value : 0;
        const max = validNumber(radialMax) && radialMax > 0 ? radialMax : 100;
        return (
          <RadialBarChart
            data={[{ label: rows[0]?.label ?? title, value: val, fill: primary }]}
            startAngle={90}
            endAngle={-270}
            innerRadius="72%"
            outerRadius="92%"
            barSize={14}
            accessibilityLayer
            {...labelProps}
          >
            <PolarAngleAxis type="number" domain={[0, max]} tick={false} />
            <RadialBar
              dataKey="value"
              background={{ fill: "var(--color-field-hover)" }}
              cornerRadius={8}
              onMouseEnter={() => onActiveIndexChange(0)}
              onMouseLeave={() => onActiveIndexChange(null)}
              {...anim}
            />
          </RadialBarChart>
        );
      }

      case "rings": {
        const ringMax = rows.reduce(
          (max, row) => (validNumber(row.value) ? Math.max(max, row.value) : max),
          1,
        );
        return (
          <RadialBarChart
            data={rows}
            startAngle={90}
            endAngle={-270}
            innerRadius="44%"
            outerRadius="94%"
            accessibilityLayer
            {...labelProps}
          >
            <PolarAngleAxis
              type="number"
              domain={[0, Math.ceil(ringMax * 1.18)]}
              tick={false}
            />
            {/* RingChart updates live center readout + progress-bar legend without tooltip overlapping center */}
            <RadialBar
              dataKey="value"
              background={{ fill: "var(--color-field-hover)" }}
              cornerRadius={6}
              onMouseEnter={(_, idx) => onActiveIndexChange(idx)}
              onMouseLeave={() => onActiveIndexChange(null)}
              {...anim}
            >
              {rows.map((row, idx) => (
                <Cell
                  key={row.label}
                  fill={row.fill ?? primary}
                  fillOpacity={activeIndex !== null && activeIndex !== idx ? DIMMED_OPACITY : 1}
                />
              ))}
            </RadialBar>
          </RadialBarChart>
        );
      }

      case "radar":
        return (
          <RadarChart data={rows} outerRadius="68%" accessibilityLayer {...labelProps}>
            <PolarGrid stroke="var(--color-line)" />
            <PolarAngleAxis dataKey="label" tick={AXIS_TICK} />
            {tooltip}
            <Radar
              dataKey="value"
              name={primaryName}
              stroke={primary}
              fill={primary}
              strokeWidth={activeSeries === 0 ? 2.5 : 2}
              strokeOpacity={primarySeriesDimmed ? 0.28 : 1}
              fillOpacity={primarySeriesDimmed ? 0.06 : activeSeries === 0 ? 0.32 : 0.22}
              dot={{ r: 3, fill: primary, strokeWidth: 0 }}
              activeDot={(p) => <DualRingDot cx={p.cx} cy={p.cy} color={primary} />}
              {...anim}
            />
            {secondaryName && (
              <Radar
                dataKey="comparison"
                name={secondaryName}
                stroke={secondary}
                fill={secondary}
                strokeWidth={activeSeries === 1 ? 2.5 : 2}
                strokeOpacity={secondarySeriesDimmed ? 0.28 : 1}
                fillOpacity={secondarySeriesDimmed ? 0.06 : activeSeries === 1 ? 0.3 : 0.18}
                dot={{ r: 3, fill: secondary, strokeWidth: 0 }}
                activeDot={(p) => <DualRingDot cx={p.cx} cy={p.cy} color={secondary} />}
                {...anim}
              />
            )}
          </RadarChart>
        );

      case "scatter":
        return (
          <ScatterChart
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            margin={{ left: 4, right: 16, top: 14, bottom: 8 }}
          >
            {grid}
            {pillXAxis}
            {yAxis}
            {tooltip}
            <Scatter
              dataKey="value"
              name={primaryName}
              fill={primary}
              onMouseEnter={(_, idx) => onActiveIndexChange(idx)}
              onMouseLeave={() => onActiveIndexChange(null)}
              {...anim}
            >
              {rows.map((row, idx) => (
                <Cell
                  key={row.label}
                  fill={primary}
                  fillOpacity={activeIndex !== null && activeIndex !== idx ? DIMMED_OPACITY : 1}
                />
              ))}
            </Scatter>
          </ScatterChart>
        );

      case "bar":
      case "hbar":
        return (
          <BarChart
            accessibilityLayer
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            layout="vertical"
            margin={{ left: 4, right: 16, top: 4, bottom: 4 }}
          >
            <CartesianGrid horizontal={false} stroke="var(--color-line)" strokeDasharray="3 4" />
            <XAxis {...BASE_AXIS} type="number" height={24} />
            <YAxis
              {...BASE_AXIS}
              type="category"
              dataKey="label"
              width={hbarLabelWidth}
              tick={{ fill: "var(--color-text-muted)", fontSize: 12 }}
            />
            {tooltip}
            <Bar
              dataKey="value"
              name={primaryName}
              fill={primary}
              radius={[0, 6, 6, 0]}
              barSize={16}
              shape={renderBarShape(0, "horizontal")}
              {...anim}
            />
          </BarChart>
        );

      case "line":
      case "spark":
      case "step":
      case "multi": {
        const isSpark = kind === "spark";
        return (
          <LineChart
            accessibilityLayer
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            margin={isSpark ? { left: 8, right: 8, top: 10, bottom: 6 } : CURVE_MARGIN}
          >
            {!isSpark && grid}
            {isSpark ? <XAxis dataKey="label" hide /> : pillXAxis}
            <YAxis
              {...BASE_AXIS}
              hide={isSpark}
              width={isSpark ? 0 : 48}
              tickCount={4}
              domain={kind === "multi" ? [0, "auto"] : ["dataMin - 1", "dataMax + 1"]}
            />
            {tooltip}
            <Line
              name={primaryName}
              dataKey="value"
              type={kind === "step" ? "stepAfter" : "monotone"}
              stroke={primary}
              strokeWidth={activeSeries === 0 ? 2.75 : 2.25}
              strokeOpacity={primarySeriesDimmed ? DIMMED_OPACITY : 1}
              connectNulls={false}
              dot={false}
              activeDot={(p) =>
                primarySeriesDimmed ? (
                  <g />
                ) : (
                  <DualRingDot cx={p.cx} cy={p.cy} color={primary} />
                )
              }
              {...anim}
            />
            {secondaryName && (
              <Line
                name={secondaryName}
                dataKey="comparison"
                type="monotone"
                stroke={secondary}
                strokeWidth={activeSeries === 1 ? 2.75 : 2.25}
                strokeOpacity={secondarySeriesDimmed ? DIMMED_OPACITY : 1}
                connectNulls={false}
                dot={false}
                activeDot={(p) =>
                  secondarySeriesDimmed ? (
                    <g />
                  ) : (
                    <DualRingDot cx={p.cx} cy={p.cy} color={secondary} />
                  )
                }
                {...anim}
              />
            )}
          </LineChart>
        );
      }

      case "area":
      case "layer":
      case "stair": {
        const grad1 = `fill-${uid}-1`;
        const grad2 = `fill-${uid}-2`;
        const stacked = kind === "layer";
        return (
          <AreaChart
            accessibilityLayer
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            margin={CURVE_MARGIN}
          >
            <defs>
              <linearGradient id={grad1} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={primary} stopOpacity={0.28} />
                <stop offset="100%" stopColor={primary} stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id={grad2} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={secondary} stopOpacity={0.24} />
                <stop offset="100%" stopColor={secondary} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            {grid}
            {pillXAxis}
            {yAxis}
            {tooltip}
            <Area
              name={primaryName}
              dataKey="value"
              type={kind === "stair" ? "stepAfter" : "monotone"}
              fill={`url(#${grad1})`}
              fillOpacity={primarySeriesDimmed ? DIMMED_OPACITY : 1}
              stroke={primary}
              strokeWidth={activeSeries === 0 ? 2.5 : 2}
              strokeOpacity={primarySeriesDimmed ? DIMMED_OPACITY : 1}
              stackId={stacked ? "a" : undefined}
              connectNulls={false}
              activeDot={(p) =>
                primarySeriesDimmed ? (
                  <g />
                ) : (
                  <DualRingDot cx={p.cx} cy={p.cy} color={primary} />
                )
              }
              {...anim}
            />
            {secondaryName && (
              <Area
                name={secondaryName}
                dataKey="comparison"
                type="monotone"
                fill={`url(#${grad2})`}
                fillOpacity={secondarySeriesDimmed ? DIMMED_OPACITY : 1}
                stroke={secondary}
                strokeWidth={activeSeries === 1 ? 2.5 : 2}
                strokeOpacity={secondarySeriesDimmed ? DIMMED_OPACITY : 1}
                stackId={stacked ? "a" : undefined}
                connectNulls={false}
                activeDot={(p) =>
                  secondarySeriesDimmed ? (
                    <g />
                  ) : (
                    <DualRingDot cx={p.cx} cy={p.cy} color={secondary} />
                  )
                }
                {...anim}
              />
            )}
          </AreaChart>
        );
      }

      case "mixed":
        return (
          <ComposedChart
            accessibilityLayer
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            margin={COMMON_MARGIN}
          >
            {grid}
            {pillXAxis}
            {yAxis}
            {tooltip}
            <Bar
              name={primaryName}
              dataKey="value"
              fill={primary}
              radius={[6, 6, 0, 0]}
              shape={renderBarShape(0, "vertical")}
              {...anim}
            />
            {secondaryName && (
              <Line
                type="monotone"
                name={secondaryName}
                dataKey="comparison"
                stroke={secondary}
                strokeWidth={activeSeries === 1 ? 2.75 : 2.25}
                strokeOpacity={secondarySeriesDimmed ? DIMMED_OPACITY : 1}
                connectNulls={false}
                dot={{ r: 3, fill: secondary, strokeWidth: 0 }}
                activeDot={(p) =>
                  secondarySeriesDimmed ? (
                    <g />
                  ) : (
                    <DualRingDot cx={p.cx} cy={p.cy} color={secondary} />
                  )
                }
                {...anim}
              />
            )}
          </ComposedChart>
        );

      default: {
        const stacked = kind === "stack";
        return (
          <BarChart
            accessibilityLayer
            {...labelProps}
            {...cartesianEvents}
            data={rows}
            margin={COMMON_MARGIN}
            barGap={rows.length > 14 ? 1 : 4}
          >
            {grid}
            {pillXAxis}
            {yAxis}
            {tooltip}
            {kind === "diverging" && (
              <ReferenceLine y={0} stroke="var(--color-control-border)" />
            )}
            <Bar
              name={primaryName}
              dataKey="value"
              stackId={stacked ? "a" : undefined}
              fill={primary}
              radius={stacked ? [0, 0, 4, 4] : [6, 6, 0, 0]}
              shape={renderBarShape(0, "vertical")}
              {...anim}
            >
              {kind === "diverging" &&
                rows.map((row) => <Cell key={row.label} fill={row.fill ?? primary} />)}
            </Bar>
            {secondaryName && (
              <Bar
                name={secondaryName}
                dataKey="comparison"
                stackId={stacked ? "a" : undefined}
                fill={secondary}
                radius={stacked ? [4, 4, 0, 0] : [6, 6, 0, 0]}
                shape={renderBarShape(1, "vertical")}
                {...anim}
              />
            )}
          </BarChart>
        );
      }
    }
  }

  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0} onResize={setPlotWidth}>
      {body()}
    </ResponsiveContainer>
  );
}
