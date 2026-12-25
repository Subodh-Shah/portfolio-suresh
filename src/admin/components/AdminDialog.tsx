import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

interface AdminDialogProps {
  open: boolean;
  title: string;
  description?: string;
  closeDisabled?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function AdminDialog({
  open,
  title,
  description,
  closeDisabled = false,
  onClose,
  children,
}: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      aria-describedby={description !== undefined ? `${id}-description` : undefined}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(42rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-foreground/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !closeDisabled) onClose();
      }}
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={`${id}-title`} className="font-serif text-xl font-bold tracking-tight">
              {title}
            </h2>
            {description !== undefined && (
              <p id={`${id}-description`} className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm -mr-2 -mt-2"
            aria-label={`Close ${title.toLowerCase()} dialog`}
            onClick={onClose}
            disabled={closeDisabled}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}
