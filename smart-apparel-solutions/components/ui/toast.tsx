
import type { HTMLAttributes, ReactNode } from "react";

interface ToastProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: "success" | "error" | "warning" | "info";
  isExiting?: boolean;
}

export function Toast({
  children,
  variant = "info",
  isExiting = false,
  className = "",
  role = "status",
  ...props
}: ToastProps) {
  const classes = [
    "ui-toast",
    `ui-toast-${variant}`,
    isExiting ? "ui-toast-exiting" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} role={role} {...props}>
      {children}
    </div>
  );
}

export default Toast;
