import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

interface PublicStatusProps {
  title: string;
  description?: string;
  action?: ReactNode;
  loading?: boolean;
}

/** Full-viewport monochrome status screen for loading and load failures. */
export function PublicStatus({
  title,
  description,
  action,
  loading = false,
}: PublicStatusProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="container-page grid min-h-screen place-items-center py-16"
    >
      <div
        className="max-w-md text-center"
        role={loading ? "status" : undefined}
        aria-live={loading ? "polite" : undefined}
        aria-busy={loading || undefined}
      >
        {loading && (
          <LoaderCircle
            aria-hidden="true"
            className="mx-auto mb-5 size-6 animate-spin text-muted-foreground"
            strokeWidth={1.75}
          />
        )}
        <h1 className="font-serif text-[clamp(2rem,5vw,2.75rem)] font-bold lowercase leading-tight tracking-[-0.02em]">
          {title}
        </h1>
        {description !== undefined && (
          <p
            role={loading ? undefined : "alert"}
            className="mt-4 text-[0.9375rem] leading-relaxed break-words text-muted-foreground"
          >
            {description}
          </p>
        )}
        {action !== undefined && <div className="mt-7">{action}</div>}
      </div>
    </main>
  );
}
