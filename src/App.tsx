import { LoaderCircle } from "lucide-react";
import { lazy, Suspense } from "react";

import { PublicSite } from "./PublicSite";

// Code-split the CMS so public visitors never download admin or firebase/auth.
const AdminApp = lazy(() => import("./admin/AdminApp"));

function isAdminRoute(): boolean {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  return path === "/admin" || path.startsWith("/admin/");
}

export default function App() {
  if (window.location.pathname.replace(/\/+$/, "") === "/secret-files") {
    return (
      <Suspense fallback={<AdminLoadingFallback />}>
        <AdminApp secretFiles />
      </Suspense>
    );
  }
  if (!isAdminRoute()) {
    return <PublicSite />;
  }

  return (
    <Suspense
      fallback={
        <main
          id="main-content"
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
            Loading admin…
          </p>
        </main>
      }
    >
      <AdminApp />
    </Suspense>
  );
}

function AdminLoadingFallback() {
  return (
    <main id="main-content" className="grid min-h-screen place-items-center px-5" role="status" aria-live="polite" aria-busy="true">
      <p className="flex items-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.75} />
        Loading admin…
      </p>
    </main>
  );
}
