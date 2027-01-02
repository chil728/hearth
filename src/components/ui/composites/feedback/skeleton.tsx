import styles from "./skeleton.module.css";

export type SkeletonLayout = "list" | "calendar" | "chart" | "profile" | "summary";
const cells = { list: 5, calendar: 35, chart: 1, profile: 4, summary: 3 };
const placeholders = Array.from({ length: cells.calendar }, (_, index) => `cell-${index + 1}`);

function Shape({ layout }: { layout: SkeletonLayout }) {
  return (
    <div className={styles.shape} data-layout={layout} aria-hidden="true">
      {placeholders.slice(0, cells[layout]).map((key) => <span key={key} />)}
    </div>
  );
}

export function Skeleton({ label, variant = "list", workspace = false, fill = false }: {
  label: string;
  variant?: SkeletonLayout;
  workspace?: boolean;
  fill?: boolean;
}) {
  return (
    <div role="status" className={styles.skeleton} data-workspace={workspace || undefined} data-fill={fill || undefined}>
      <span className={styles.label}>{label}</span>
      {workspace ? (
        <div className={styles.workspace} aria-hidden="true">
          <div className={styles.nav}><Shape layout="list" /></div>
          <div className={styles.main}>
            <div className={styles.bar} />
            <div className={styles.sections}>
              <Shape layout={variant} />
              {variant === "summary" && <Shape layout="chart" />}
            </div>
          </div>
        </div>
      ) : <Shape layout={variant} />}
    </div>
  );
}
