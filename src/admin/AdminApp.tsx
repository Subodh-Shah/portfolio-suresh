import { LoaderCircle, ShieldAlert } from "lucide-react";
import { useEffect, type ReactNode } from "react";

import { firebaseSetupMessage } from "../config/firebase";
import { AuthProvider, useAuth } from "../hooks/useAuth";
import type { AppError } from "../types/common";
import { AdminLogin } from "./AdminLogin";
import { AdminWorkspace } from "./AdminWorkspace";
import { AdminToastProvider } from "./components/Toast";
import { SignOutButton } from "./components/SignOutButton";
import { SecretFilesPage } from "../components/SecretFilesPage";
import { adminGateView } from "./adminGateState";

/**
 * Keeps the admin out of search indexes and gives the tab a clear title.
 * Restores the previous metadata on unmount (React StrictMode double-mounts
 * effects in development, so cleanup must be exact).
 */
function useAdminDocumentMeta(secretFiles: boolean): void {
  useEffect(() => {
    const previousTitle = document.title;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    let created = false;
    let previousRobots: string | null = null;

    if (meta === null) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
      created = true;
    } else {
      previousRobots = meta.content;
    }
    meta.content = "noindex, nofollow";
    document.title = secretFiles ? "Secret files — Portfolio" : "Admin — Portfolio";

    return () => {
      document.title = previousTitle;
      if (created) meta?.remove();
      else if (previousRobots !== null) meta?.setAttribute("content", previousRobots);
    };
  }, [secretFiles]);
}

function CenteredScreen({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon?: "alert";
  children?: ReactNode;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="container-page grid min-h-screen place-items-center py-12"
    >
      <div className="panel w-full max-w-md p-6 text-center sm:p-8">
        {icon === "alert" && (
          <ShieldAlert
            aria-hidden="true"
            className="mx-auto mb-4 size-7 text-muted-foreground"
            strokeWidth={1.5}
          />
        )}
        <h1 className="font-serif text-2xl font-bold tracking-tight">
          {title}
        </h1>
        <p
          role="alert"
          className="mt-3 text-sm leading-relaxed break-words text-muted-foreground"
        >
          {description}
        </p>
        {children !== undefined && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {children}
          </div>
        )}
      </div>
    </main>
  );
}

function AdminLoading({ label }: { label: string }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="grid min-h-screen place-items-center px-5"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <p className="flex items-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle
          aria-hidden="true"
          className="size-4 animate-spin"
          strokeWidth={1.75}
        />
        {label}
      </p>
    </main>
  );
}

function AccessDenied() {
  const { user } = useAuth();
  const email = user?.email ?? "this account";
  return (
    <CenteredScreen
      title="Not authorized"
      description={`${email} is signed in, but it doesn't have admin access. Ask the project owner to add your user ID under admins/{uid} with role "admin".`}
      icon="alert"
    >
      <SignOutButton variant="button" />
      <a href="/" className="btn btn-ghost">
        View public site
      </a>
    </CenteredScreen>
  );
}

function AccessError({ error }: { error: AppError | null }) {
  const { recheckAdmin } = useAuth();
  return (
    <CenteredScreen
      title="Couldn’t verify access"
      description={
        error?.message ??
        "A network error occurred while checking admin access. Try again."
      }
      icon="alert"
    >
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => {
          void recheckAdmin();
        }}
      >
        Try again
      </button>
      <SignOutButton variant="button" />
    </CenteredScreen>
  );
}

function AdminGate({ secretFiles }: { secretFiles: boolean }) {
  const { status, adminStatus, adminError } = useAuth();
  const view = adminGateView(status, adminStatus);

  if (view === "loading") {
    return <AdminLoading label="Checking sign-in…" />;
  }

  if (view === "signed-out") {
    return <AdminLogin />;
  }

  if (view === "checking") {
    return <AdminLoading label="Verifying admin access…" />;
  }

  if (view === "denied") {
    return <AccessDenied />;
  }

  if (view === "error") {
    return <AccessError error={adminError} />;
  }

  return secretFiles ? <SecretFilesPage /> : <AdminWorkspace />;
}

export default function AdminApp({ secretFiles = false }: { secretFiles?: boolean }) {
  useAdminDocumentMeta(secretFiles);

  if (firebaseSetupMessage !== null) {
    return (
      <CenteredScreen
        title="Admin unavailable"
        description={firebaseSetupMessage}
        icon="alert"
      >
        <a href="/" className="btn btn-secondary">
          Back to site
        </a>
      </CenteredScreen>
    );
  }

  return (
    <AdminToastProvider>
      <AuthProvider>
      <AdminGate secretFiles={secretFiles} />
      </AuthProvider>
    </AdminToastProvider>
  );
}
