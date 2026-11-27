import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "../lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  showPasswordToggle?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      helperText,
      startIcon,
      endIcon,
      className = "",
      id,
      type,
      showPasswordToggle,
      ...props
    },
    ref
  ) => {
    const fallbackId = React.useId();
    const inputId =
      id || (label ? label.toLowerCase().replace(/\s+/g, "-") : fallbackId);

    const isPassword = type === "password" || Boolean(showPasswordToggle);
    const [isPasswordVisible, setIsPasswordVisible] = React.useState(false);
    const effectiveType = isPassword
      ? isPasswordVisible
        ? "text"
        : "password"
      : type;

    const passwordToggle = isPassword ? (
      <button
        type="button"
        onClick={() => setIsPasswordVisible((v) => !v)}
        className="pointer-events-auto flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors p-1 rounded focus:outline-none focus-visible:ring-1 focus-visible:ring-ring cursor-pointer"
        aria-label={isPasswordVisible ? "Hide password" : "Show password"}
        title={isPasswordVisible ? "Hide password" : "Show password"}
        tabIndex={-1}
        data-testid="password-toggle-btn"
      >
        {isPasswordVisible ? (
          <EyeOff className="h-4 w-4" data-testid="eye-off-icon" />
        ) : (
          <Eye className="h-4 w-4" data-testid="eye-icon" />
        )}
      </button>
    ) : null;

    const effectiveEndIcon = endIcon ?? passwordToggle;

    const inputNode = (
      <input
        ref={ref}
        id={label ? inputId : id}
        type={effectiveType}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#1E202E] dark:bg-[#12131A] dark:text-slate-100",
          startIcon && "pl-9",
          effectiveEndIcon && "pr-9",
          error && "border-red-500 focus-visible:ring-red-500 dark:border-red-500",
          className
        )}
        {...props}
      />
    );

    const renderedInput =
      startIcon || effectiveEndIcon ? (
        <div className="relative flex items-center w-full">
          {startIcon && (
            <div className="pointer-events-none absolute left-3 flex items-center justify-center text-muted-foreground [&>svg]:h-4 [&>svg]:w-4">
              {startIcon}
            </div>
          )}
          {inputNode}
          {effectiveEndIcon && (
            <div
              className={cn(
                "absolute right-2.5 flex items-center justify-center text-muted-foreground [&>svg]:h-4 [&>svg]:w-4",
                !isPassword && "pointer-events-none"
              )}
            >
              {effectiveEndIcon}
            </div>
          )}
        </div>
      ) : (
        inputNode
      );

    if (!label && !error && !helperText) {
      return renderedInput;
    }

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {label}
          </label>
        )}
        {renderedInput}
        {error && (
          <p className="text-xs text-destructive dark:text-rose-400">{error}</p>
        )}
        {helperText && !error && (
          <p className="text-xs text-muted-foreground">{helperText}</p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
