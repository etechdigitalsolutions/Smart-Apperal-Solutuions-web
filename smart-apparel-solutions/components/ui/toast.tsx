
import type { HTMLAttributes, ReactNode } from "react";

interface ToastProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  variant?: "default" | "success" | "error";
}

export function Toast({
  children,
  variant = "default",
  className = "",
  role = "status",
  ...props
}: ToastProps) {
  const classes = [
    "ui-toast",
    variant === "success" ? "ui-toast-success" : "",
    variant === "error" ? "ui-toast-error" : "",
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
