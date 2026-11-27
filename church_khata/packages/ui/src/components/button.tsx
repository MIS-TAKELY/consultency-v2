import * as React from "react";
import { cn } from "../lib/utils";

export type ButtonVariant =
  | "default"
  | "secondary"
  | "outline"
  | "ghost"
  | "destructive"
  | "link"
  | "primary"
  | "danger";

export type ButtonSize = "default" | "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: React.ReactNode;
}

const variantStyles: Record<string, string> = {
  default:
    "bg-[#4F46E5] text-white shadow-sm hover:bg-[#4338CA] dark:bg-[#4F46E5] dark:text-white dark:hover:bg-[#4338CA]",
  primary:
    "bg-[#4F46E5] text-white shadow-sm hover:bg-[#4338CA] dark:bg-[#4F46E5] dark:text-white dark:hover:bg-[#4338CA]",
  secondary:
    "border border-border bg-card text-foreground shadow-sm hover:bg-muted/80 dark:bg-card dark:text-foreground dark:hover:bg-muted/80",
  outline:
    "border border-border bg-background shadow-sm hover:bg-muted hover:text-foreground dark:border-border dark:bg-background dark:hover:bg-muted dark:hover:text-foreground",
  ghost:
    "text-foreground hover:bg-muted hover:text-foreground hover:underline dark:text-foreground dark:hover:bg-muted dark:hover:text-foreground",
  destructive:
    "bg-[#EF4444] text-white shadow-sm hover:bg-red-600 dark:bg-[#EF4444] dark:hover:bg-red-600",
  danger:
    "bg-[#EF4444] text-white shadow-sm hover:bg-red-600 dark:bg-[#EF4444] dark:hover:bg-red-600",
  link: "text-[#4F46E5] dark:text-[#818CF8] underline-offset-4 hover:underline",
};

const sizeStyles: Record<string, string> = {
  default: "min-h-[44px] h-11 px-4 py-2 text-sm",
  md: "min-h-[44px] h-11 px-4 py-2 text-sm",
  sm: "h-8 rounded-md px-3 text-xs",
  lg: "min-h-[48px] h-12 rounded-md px-8 text-base",
  icon: "h-9 w-9 p-0",
};

export interface ButtonVariantsOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

export function buttonVariants({
  variant = "default",
  size = "default",
  className,
}: ButtonVariantsOptions = {}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:bg-[#D1D5DB] disabled:text-gray-500 disabled:opacity-70 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_[data-icon]]:size-4 [&_[data-icon]]:shrink-0",
    variantStyles[variant] || variantStyles.default,
    sizeStyles[size] || sizeStyles.default,
    className
  );
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "default",
      size = "default",
      children,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={buttonVariants({ variant, size, className })}
        {...props}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";
