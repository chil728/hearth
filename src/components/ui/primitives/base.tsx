import Image from "next/image";
import NextLink from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { paths } from "../foundations/symbols";
import { Tooltip } from "./tooltip";
import control from "../foundations/control.module.css";
import styles from "./base.module.css";

export type Size = "sm" | "md" | "lg";
export type Tone = "neutral" | "info" | "success" | "warning" | "danger";
export type IconName = keyof typeof paths;

export function Icon({ name, size, label }: { name: IconName; size?: Size; label?: string }) {
  return (
    <svg
      className={styles.icon}
      data-size={size}
      viewBox="0 0 24 24"
      role={label ? "img" : undefined}
      aria-hidden={!label}
      aria-label={label}
      focusable="false"
    >
      <path d={paths[name]} fill="currentColor" />
    </svg>
  );
}

export function BrandMark({ size, label }: { size?: Size; label?: string }) {
  return (
    <svg
      className={styles.brandMark}
      data-size={size}
      viewBox="0 0 64 64"
      fill="none"
      role={label ? "img" : undefined}
      aria-hidden={!label}
      aria-label={label}
      focusable="false"
    >
      <path
        d="M8.5 4H55.5A4.5 4.5 0 0 1 60 8.5V60H48.5V34.5A16.5 16.5 0 0 0 15.5 34.5V60H4V8.5A4.5 4.5 0 0 1 8.5 4Z"
        fill="var(--color-accent-primary, #0ea5e9)"
      />
      <path
        d="M32 26.5L41.34 44.71A10.5 10.5 0 1 1 22.66 44.71Z"
        fill="var(--color-accent-secondary, #f97316)"
      />
    </svg>
  );
}

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "inline"
  | "field"
  | "ghost"
  | "danger"
  | "light"
  | "contrast"
  | "entry";

export type ButtonShape = "default" | "pill";

type ButtonProps = Omit<ComponentProps<"button">, "style" | "className" | "children"> & {
  "data-circle"?: "";
  variant?: ButtonVariant;
  size?: Size;
  shape?: ButtonShape;
  fullWidth?: boolean;
  icon?: IconName;
  trailingIcon?: IconName;
  href?: string;
};

export function Button({
  type = "button",
  variant = "primary",
  size = "md",
  shape = "default",
  fullWidth,
  icon,
  trailingIcon,
  href,
  children,
  ...props
}: ButtonProps & { children: ReactNode }) {
  const className =
    variant === "inline"
      ? styles.inlineLink
      : variant === "field"
        ? [control.control, control.inputGroup, control.trigger].join(" ")
        : styles.button;
  const isEntry = variant === "entry";
  const entryGlyph = trailingIcon ?? icon ?? "login";

  const content = isEntry ? (
    <>
      <span className={styles.entryLabel}>{children}</span>
      <span className={styles.entryBadge} aria-hidden="true">
        <span className={styles.entryGlyphPrimary}>
          <Icon name={entryGlyph} size="sm" />
        </span>
        <span className={styles.entryGlyphIncoming}>
          <Icon name={entryGlyph} size="sm" />
        </span>
      </span>
    </>
  ) : (
    <>
      {icon && <Icon name={icon} />}
      {children}
      {trailingIcon && <Icon name={trailingIcon} />}
    </>
  );

  if (href) {
    return (
      <NextLink
        href={href}
        className={className}
        data-variant={variant}
        data-size={size}
        data-shape={isEntry ? "pill" : shape}
        data-full={fullWidth}
        data-circle={props["data-circle"]}
        aria-label={props["aria-label"]}
      >
        {content}
      </NextLink>
    );
  }

  return (
    <button
      {...props}
      type={type}
      className={className}
      data-variant={variant}
      data-size={size}
      data-shape={isEntry ? "pill" : shape}
      data-full={fullWidth}
    >
      {content}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  variant = "ghost",
  ...props
}: Omit<ButtonProps, "fullWidth" | "shape" | "trailingIcon" | "variant"> & {
  icon: IconName;
  label: string;
  variant?: Exclude<ButtonVariant, "inline" | "field" | "entry">;
}) {
  return (
    <Button {...props} variant={variant} aria-label={label} data-circle="">
      <Icon name={icon} />
      <Tooltip label={label} />
    </Button>
  );
}

export function Link({
  href,
  children,
  icon,
  external,
  size = "md",
}: {
  href: string;
  children: ReactNode;
  icon?: IconName;
  external?: boolean;
  size?: Size;
}) {
  return (
    <NextLink
      href={href}
      className={styles.link}
      data-size={size}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      {icon && <Icon name={icon} />}
      {children}
      {external && <Icon name="open-in-new" label="在新分頁開啟" size="sm" />}
    </NextLink>
  );
}

export function Badge({
  children,
  tone = "neutral",
  size = "md",
}: {
  children: ReactNode;
  tone?: Tone;
  size?: Size;
}) {
  return (
    <span className={styles.badge} data-tone={tone} data-size={size}>
      {children}
    </span>
  );
}

export function Avatar({ name, src, size = "md" }: { name: string; src?: string; size?: Size }) {
  return (
    <span className={styles.avatar} data-size={size} role="img" aria-label={name}>
      {src ? <Image src={src} alt="" width={64} height={64} /> : Array.from(name.trim())[0]}
    </span>
  );
}

export function Text({
  children,
  muted,
  small,
}: {
  children: ReactNode;
  muted?: boolean;
  small?: boolean;
}) {
  return (
    <span className={styles.text} data-muted={muted} data-small={small}>
      {children}
    </span>
  );
}
