import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { Badge, type Tone } from "../../primitives/base";
import styles from "./card.module.css";

export type CardVariant =
  | "default"
  | "elevated"
  | "subtle"
  | "outline"
  | "dashed"
  | "interactive"
  | "accent";

export type CardMetric = {
  value: string;
  unit?: string;
  detail?: string;
};

export type CardTag = {
  label: string;
  tone?: Tone;
};

export type CardMetaItem = {
  label: string;
  value: string;
};

export type CardImage = {
  src: string;
  alt: string;
};

export type CardProps = {
  children?: ReactNode;
  padding?: 12 | 16 | 20 | 24 | 32;
  variant?: CardVariant;
  orientation?: "vertical" | "horizontal";
  /** Renders header + metric inside a full-bleed upper band separated by a horizontal hairline */
  splitHorizontal?: boolean;
  image?: CardImage;
  media?: ReactNode;
  mediaAspect?: "wide" | "compact" | "square";
  leading?: ReactNode;
  title?: string;
  subtitle?: string;
  description?: string;
  metric?: CardMetric;
  tags?: readonly CardTag[];
  meta?: readonly CardMetaItem[];
  action?: ReactNode;
  footer?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
};

export function CardDateBadge({ month, day }: { month: string; day: string | number }) {
  return (
    <span className={styles.dateBadge} aria-hidden="true">
      <span className={styles.dateMonth}>{month}</span>
      <span className={styles.dateDay}>{day}</span>
    </span>
  );
}

export function Card({
  children,
  padding = 20,
  variant = "default",
  orientation = "vertical",
  splitHorizontal = false,
  image,
  media,
  mediaAspect = "compact",
  leading,
  title,
  subtitle,
  description,
  metric,
  tags,
  meta,
  action,
  footer,
  selected,
  onClick,
}: CardProps) {
  const sub = subtitle ?? description;
  const hasHeader = Boolean(leading || title || sub || action);
  const padStyle = { "--card-pad": `${padding}px` } as CSSProperties;

  const headerBlock = hasHeader ? (
    <div className={styles.header}>
      <div className={styles.headLead}>
        {leading && <div className={styles.leading}>{leading}</div>}
        {(title || sub) && (
          <div className={styles.headCopy}>
            {title && <strong className={styles.title}>{title}</strong>}
            {sub && <span className={styles.subtitle}>{sub}</span>}
          </div>
        )}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  ) : null;

  const metricBlock = metric ? (
    <div className={styles.metric}>
      <div className={styles.metricLine}>
        <strong className={styles.metricValue}>{metric.value}</strong>
        {metric.unit && <span className={styles.metricUnit}>{metric.unit}</span>}
      </div>
      {metric.detail && <span className={styles.metricDetail}>{metric.detail}</span>}
    </div>
  ) : null;

  const mediaNode = image ? (
    <Image src={image.src} alt={image.alt} width={640} height={360} />
  ) : (
    media
  );

  const content = (
    <>
      {mediaNode && (
        <div className={styles.media} data-aspect={mediaAspect}>
          {mediaNode}
        </div>
      )}
      {splitHorizontal && (headerBlock || metricBlock) && (
        <div className={styles.topBand} style={padStyle}>
          {headerBlock}
          {metricBlock}
        </div>
      )}
      <div className={styles.inner} style={padStyle}>
        {!splitHorizontal && headerBlock}
        {!splitHorizontal && metricBlock}

        {children && <div className={styles.body}>{children}</div>}

        {tags && tags.length > 0 && (
          <div className={styles.tags}>
            {tags.map((tag) => (
              <Badge key={tag.label} size="sm" tone={tag.tone ?? "neutral"}>
                {tag.label}
              </Badge>
            ))}
          </div>
        )}

        {meta && meta.length > 0 && (
          <dl className={styles.meta}>
            {meta.map((item) => (
              <div key={item.label} className={styles.metaItem}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={styles.card}
        data-variant={variant === "default" ? "interactive" : variant}
        data-orientation={orientation}
        data-selected={selected || undefined}
        aria-pressed={selected}
        data-clickable="true"
        onClick={onClick}
      >
        {content}
      </button>
    );
  }

  return (
    <article
      className={styles.card}
      data-variant={variant}
      data-orientation={orientation}
      data-selected={selected || undefined}
    >
      {content}
    </article>
  );
}

export function CardRow({
  children,
  columns = 2,
  ratio,
}: {
  children: ReactNode;
  columns?: 2 | 3;
  ratio?: "wide-narrow";
}) {
  return (
    <div
      className={styles.galleryRow}
      data-cols={ratio ? undefined : columns}
      data-ratio={ratio}
    >
      {children}
    </div>
  );
}
