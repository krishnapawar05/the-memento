import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonStyles = cva("ui-button", {
  variants: {
    variant: {
      solid: "ui-button-solid",
      outline: "ui-button-outline",
      light: "ui-button-light",
      ghost: "ui-button-ghost",
    },
    size: { default: "", icon: "ui-button-icon" },
  },
  defaultVariants: { variant: "solid", size: "default" },
});

export function Button({
  asChild = false,
  variant,
  size,
  className,
  ...props
}: ComponentProps<"button"> & VariantProps<typeof buttonStyles> & { asChild?: boolean }) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
