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

export function GoogleMark() {
  return (
    <svg className={styles.googleMark} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96"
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
  | "light"
  | "contrast"
  | "entry";

export type ButtonShape = "default" | "pill";

type ButtonProps = Omit<ComponentProps<"button">, "style" | "className" | "children"> & {
  tone?: Tone;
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
  tone = variant === "primary" ? "info" : "neutral",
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
        data-tone={tone}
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
      data-tone={tone}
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
