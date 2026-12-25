import { LogOut } from "lucide-react";
import { useState } from "react";

import { useAuth } from "../../hooks/useAuth";
import { isAppError } from "../../utils/firebaseErrors";

interface SignOutButtonProps {
  /** "link" for the admin header, "button" for message screens. */
  variant?: "header" | "button";
}

/** Sign-out control with duplicate-submit guard and inline error feedback. */
export function SignOutButton({ variant = "header" }: SignOutButtonProps) {
  const { signOutUser } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut(): Promise<void> {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await signOutUser();
      // On success the auth listener unmounts this screen; no further state.
    } catch (caught) {
      setError(isAppError(caught) ? caught.message : "Unable to sign out.");
      setSubmitting(false);
    }
  }

  if (variant === "button") {
    return (
      <div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={submitting}
          onClick={() => {
            void handleSignOut();
          }}
        >
          {submitting ? "Signing out…" : "Sign out"}
        </button>
        {error !== null && (
          <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="inline-flex size-10 cursor-pointer items-center justify-center gap-1.5 rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-60 sm:w-auto sm:px-3"
        disabled={submitting}
        onClick={() => {
          void handleSignOut();
        }}
      >
        <LogOut aria-hidden="true" className="size-4" strokeWidth={1.75} />
        <span className="sr-only sm:not-sr-only">
          {submitting ? "Signing out…" : "Sign out"}
        </span>
      </button>
      {error !== null && (
        <p
          role="alert"
          className="absolute top-full right-0 z-50 mt-1 w-56 rounded-lg border border-red-600/30 bg-background px-3 py-2 text-xs text-red-700 shadow-lg dark:border-red-400/40 dark:text-red-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}
