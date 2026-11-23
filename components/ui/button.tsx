import Link from "next/link";
import { forwardRef, type ComponentProps } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "inverse" | "ghost-inverse";
export type ButtonSize = "sm" | "md" | "lg" | "xl" | "icon" | "icon-sm";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border font-medium transition-colors duration-[120ms] ease-out select-none disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 [&_svg]:shrink-0";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand-700 border-brand-700 text-white hover:bg-brand-800 hover:border-brand-800 disabled:bg-ink-200 disabled:border-ink-200 disabled:text-ink-500",
  secondary:
    "bg-white border-ink-200 text-ink-950 hover:bg-ink-50 disabled:text-ink-400 disabled:hover:bg-white",
  ghost: "bg-transparent border-transparent text-ink-700 hover:bg-ink-100 disabled:text-ink-400",
  danger:
    "bg-danger border-danger text-white hover:bg-[#9F1239] hover:border-[#9F1239] disabled:opacity-60",
  /** Primary action on dark (ink-950) surfaces — landing hero, CTA band */
  inverse: "bg-white border-white text-ink-950 hover:bg-ink-100 hover:border-ink-100 disabled:opacity-60",
  /** Secondary/ghost action on dark surfaces */
  "ghost-inverse": "bg-transparent border-transparent text-ink-300 hover:bg-white/10 hover:text-white disabled:opacity-60",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-3.5 text-[14px]",
  lg: "h-10 px-4 text-[14px]",
  /** Marketing CTAs only (landing page) */
  xl: "h-12 px-5 text-[15px]",
  icon: "h-9 w-9 p-0",
  "icon-sm": "h-8 w-8 p-0",
};

export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, className, children, disabled, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
});

interface ButtonLinkProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function ButtonLink({ variant = "secondary", size = "md", className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
