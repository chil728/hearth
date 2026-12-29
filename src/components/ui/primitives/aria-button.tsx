"use client";

import { Button as Trigger } from "react-aria-components";
import type { ComponentProps } from "react";
import { IconButton } from "./base";

// React Aria owns the slot, focus, and press behavior. Forward its DOM props and ref.
export function AriaIconButton({
  slot,
  isDisabled,
  ...button
}: Pick<ComponentProps<typeof IconButton>, "icon" | "label" | "size" | "variant"> & {
  slot?: string;
  isDisabled?: boolean;
}) {
  return (
    <Trigger
      slot={slot}
      isDisabled={isDisabled}
      aria-label={button.label}
      render={(props) => <IconButton {...props} {...button} />}
    />
  );
}
