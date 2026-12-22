import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonStyles = cva(
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 text-sm font-semibold transition-[background-color,border-color,color,box-shadow] duration-[var(--motion-fast)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:pointer-events-none disabled:opacity-45 active:translate-y-px",
  {
    variants: {
      variant: {
        primary: "bg-[var(--primary)] text-white shadow-[0_2px_4px_rgba(23,60,69,.10)] hover:bg-[var(--primary-strong)] active:bg-[#102e34]",
        secondary: "border border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--line-strong)] hover:bg-[var(--surface-soft)]",
        ghost: "text-[var(--muted-ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]",
        accent: "bg-[var(--accent-soft)] text-[var(--primary-strong)] hover:bg-[var(--panel)]",
        danger: "border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100",
      },
      size: {
        default: "min-h-10",
        icon: "h-10 w-10 min-h-10 rounded-[var(--radius-control)] p-0",
        small: "min-h-9 rounded-[10px] px-3 text-xs",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonStyles> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Component = asChild ? Slot : "button";
  return <Component className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}
