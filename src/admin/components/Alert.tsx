import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { clsx } from "clsx";
import type { ReactNode } from "react";

export type AlertTone = "success" | "error" | "info";

interface AlertProps {
  tone: AlertTone;
  children: ReactNode;
  onDismiss?: () => void;
}

const TONE_CLASSES: Record<AlertTone, string> = {
  success: "border-border bg-muted text-foreground",
  info: "border-border bg-muted/60 text-foreground",
  error:
    "border-red-600/30 bg-red-600/5 text-red-700 dark:border-red-400/40 dark:bg-red-400/10 dark:text-red-300",
};

const TONE_ICONS = {
  success: CircleCheck,
  info: Info,
  error: CircleAlert,
} as const;

/** Inline admin feedback banner with an icon + text (never color alone). */
export function Alert({ tone, children, onDismiss }: AlertProps) {
  const Icon = TONE_ICONS[tone];
  const isError = tone === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={clsx(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm leading-relaxed",
        TONE_CLASSES[tone],
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
      <div className="min-w-0 flex-1 break-words">{children}</div>
      {onDismiss !== undefined && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="-m-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full opacity-70 transition-opacity hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
        </button>
      )}
    </div>
  );
}
