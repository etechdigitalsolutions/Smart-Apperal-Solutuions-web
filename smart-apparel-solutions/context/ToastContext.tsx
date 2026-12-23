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
import { CheckCircle, XCircle, AlertCircle } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

type ToastVariant = "success" | "error" | "default";

interface ToastMessage {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  showToast: (
    message: string,
    variant?: ToastVariant,
    duration?: number,
  ) => void;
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

  const dismissToast = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);

    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (
      message: string,
      variant: ToastVariant = "default",
      duration = 3000,
    ) => {
      const id = ++nextId.current;

      setToasts((current) => [
        ...current,
        { id, message, variant },
      ]);

      const timer = setTimeout(() => {
        dismissToast(id);
      }, duration);

      timers.current.set(id, timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    return () => {
      timers.current.forEach((timer) => clearTimeout(timer));
      timers.current.clear();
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
            >
            {toast.variant === "success" ? (
                <CheckCircle size={20} />
            ) : toast.variant === "error" ? (
                <AlertCircle size={20} />
            ) : (
                <XCircle size={20} />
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
