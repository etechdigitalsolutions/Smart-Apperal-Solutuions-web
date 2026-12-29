"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Toast from "@/components/ui/toast";
import { AlertCircle, AlertTriangle, CheckCircle, Info } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export type ToastVariant = "success" | "error" | "warning" | "info";

interface ToastOptions {
  type: ToastVariant;
  message: string;
  duration?: number;
}

interface ToastMessage {
  id: number;
  message: string;
  variant: ToastVariant;
  isExiting: boolean;
}

type ShowToast = (
  ...args: [ToastOptions] | [string, (ToastVariant | "default")?, number?]
) => void;

const technicalErrorDetails =
  /\b(?:sqlstate|postgres(?:ql)?|supabase|stack trace|permission denied for (?:table|relation)|syntax error at or near)\b|\b(?:select\s+.+\s+from|insert\s+into|update\s+\w+\s+set|delete\s+from)\b|^\s*at\s+\S|\bBearer\s+[A-Za-z0-9._~+/-]+=*|\b(?:service_role|secret|api[_-]?key)\s*[:=]\s*\S+|\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./im;

interface ToastContextValue {
  showToast: ShowToast;
}

const ToastContext = createContext<ToastContextValue | undefined>(
  undefined,
);

export function ToastProvider({ children }: { children: ReactNode }) {
  const { translate } = useLanguage();
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const nextId = useRef(0);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const exitTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const recentMessages = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);

    setToasts((current) =>
      current.map((toast) =>
        toast.id === id ? { ...toast, isExiting: true } : toast,
      ),
    );

    const existingExitTimer = exitTimers.current.get(id);
    if (existingExitTimer) clearTimeout(existingExitTimer);
    exitTimers.current.set(
      id,
      setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
        exitTimers.current.delete(id);
      }, 180),
    );
  }, []);

  const showToast = useCallback<ShowToast>(
    (...args) => {
      const [rawMessage, variant, duration] =
        typeof args[0] === "string"
          ? [
              args[0],
              args[1] === "default" ? "info" : args[1] ?? "info",
              args[2] ?? 3500,
            ]
          : [
              args[0].message,
              args[0].type,
              args[0].duration ?? 3500,
            ];
      const message =
        variant === "error" && technicalErrorDetails.test(rawMessage)
          ? "Something went wrong. Please try again."
          : rawMessage;
      if (!message.trim()) return;

      const now = Date.now();
      const duplicateKey = `${variant}:${message}`;
      const duplicateUntil = recentMessages.current.get(duplicateKey) ?? 0;
      if (duplicateUntil > now) return;
      recentMessages.current.set(duplicateKey, now + 1000);
      recentMessages.current.forEach((expiresAt, key) => {
        if (expiresAt <= now) recentMessages.current.delete(key);
      });

      const id = ++nextId.current;
      setToasts((current) => [
        ...current.slice(-4),
        { id, message, variant, isExiting: false },
      ]);

      const timer = setTimeout(() => {
        dismissToast(id);
      }, duration);

      timers.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    const toastTimers = timers.current;
    const toastExitTimers = exitTimers.current;
    const recentToastMessages = recentMessages.current;
    return () => {
      toastTimers.forEach((timer) => clearTimeout(timer));
      toastTimers.clear();
      toastExitTimers.forEach((timer) => clearTimeout(timer));
      toastExitTimers.clear();
      recentToastMessages.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      <div className="toast-container" aria-label={translate("Notifications")}>
        {toasts.map((toast) => (
          <Toast
            key={toast.id}
            variant={toast.variant}
            role={toast.variant === "error" ? "alert" : "status"}
            isExiting={toast.isExiting}
          >
            {toast.variant === "success" ? (
              <CheckCircle size={20} aria-hidden="true" />
            ) : toast.variant === "error" ? (
              <AlertCircle size={20} aria-hidden="true" />
            ) : toast.variant === "warning" ? (
              <AlertTriangle size={20} aria-hidden="true" />
            ) : (
              <Info size={20} aria-hidden="true" />
            )}

            <span>{translate(toast.message)}</span>

            <button
                type="button"
                className="toast-dismiss"
                onClick={() => dismissToast(toast.id)}
                aria-label={translate("Dismiss notification")}
            >
                ×
            </button>
            </Toast>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }

  return context;
}
