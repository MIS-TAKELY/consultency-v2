import * as React from "react";
import { cn } from "../lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  header?: React.ReactNode;
  footer?: React.ReactNode;
}

export const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-6", className)}
    {...props}
  />
));
CardHeader.displayName = "CardHeader";

export const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "font-semibold leading-none tracking-tight text-foreground",
      className
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

export const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

export const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-0", className)}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, header, footer, children, ...props }, ref) => {
    // If explicit header or footer props are provided (legacy usage)
    if (header || footer) {
      return (
        <div
          ref={ref}
          className={cn(
            "rounded-xl border border-border bg-card text-card-foreground shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]",
            className
          )}
          {...props}
        >
          {header && (
            <div className="border-b border-border px-5 py-4">
              {header}
            </div>
          )}
          <div className="p-5">{children}</div>
          {footer && (
            <div className="border-t border-border px-5 py-3.5 bg-muted rounded-b-xl">
              {footer}
            </div>
          )}
        </div>
      );
    }

    // Check if children contain subcomponents
    const hasSubcomponents = React.Children.toArray(children).some(
      (child) =>
        React.isValidElement(child) &&
        (child.type === CardHeader ||
          child.type === CardContent ||
          child.type === CardFooter ||
          child.type === CardTitle ||
          child.type === CardDescription)
    );

    if (hasSubcomponents) {
      return (
        <div
          ref={ref}
          className={cn(
            "rounded-xl border border-border bg-card text-card-foreground shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]",
            className
          )}
          {...props}
        >
          {children}
        </div>
      );
    }

    // Legacy card with bare children (provide standard p-5 padding for backward compatibility, unless explicit padding is passed)
    const hasExplicitPadding = Boolean(
      className && /\bp-\d|\bpx-\d|\bpy-\d/.test(className)
    );

    return (
      <div
        ref={ref}
        className={cn(
          "rounded-xl border border-border bg-card text-card-foreground shadow-sm dark:bg-[#12131A] dark:border-[#1E202E]",
          className
        )}
        {...props}
      >
        {hasExplicitPadding ? children : <div className="p-5">{children}</div>}
      </div>
    );
  }
);
Card.displayName = "Card";
