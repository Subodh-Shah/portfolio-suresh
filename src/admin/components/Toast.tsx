import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type ToastTone = "success" | "error" | "info";

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastApi {
  show: (tone: ToastTone, message: string) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TONE_CLASS: Record<ToastTone, string> = {
  success: "border-border bg-card text-foreground",
  info: "border-border bg-card text-foreground",
  error: "border-red-600/30 bg-card text-red-700 dark:border-red-400/40 dark:text-red-300",
};

const TONE_ICON = {
  success: CircleCheck,
  info: Info,
  error: CircleAlert,
} as const;

export function AdminToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback((tone: ToastTone, message: string) => {
    const id = ++nextId.current;
    setItems((current) => [...current.slice(-2), { id, tone, message }]);
    timers.current.set(id, window.setTimeout(() => dismiss(id), tone === "error" ? 8_000 : 5_000));
  }, [dismiss]);

  useEffect(() => () => {
    for (const timer of timers.current.values()) window.clearTimeout(timer);
    timers.current.clear();
  }, []);

  return (
    <ToastContext.Provider value={{ show, dismiss }}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="pointer-events-none fixed top-4 right-4 z-[200] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {items.map((item) => {
          const Icon = TONE_ICON[item.tone];
          const error = item.tone === "error";
          return (
            <div
              key={item.id}
              role={error ? "alert" : "status"}
              aria-live={error ? "assertive" : "polite"}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed shadow-lg shadow-foreground/10 ${TONE_CLASS[item.tone]}`}
            >
              <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p className="min-w-0 flex-1 break-words">{item.message}</p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="grid size-11 -my-1 -mr-1 shrink-0 place-items-center rounded-full opacity-70 hover:bg-muted hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useAdminToast(): ToastApi {
  const toast = useContext(ToastContext);
  if (toast === null) throw new Error("AdminToastProvider is missing.");
  return toast;
}
