import { useCallback, useEffect, useRef, useState } from "react";

import {
  PUBLIC_SITE_FRESH_MS,
  readPublicSiteCache,
  subscribePublicSiteCache,
  writePublicSiteCache,
  type PublicSiteEntry,
} from "../services/publicSiteCache";
import type { AppError } from "../types/common";
import type { SavedSite } from "../types/site";
import { toAppError } from "../utils/firebaseErrors";
import { appLog } from "../utils/appLog";
import type { AsyncResult } from "./useAsync";

type PublicSiteState = Omit<AsyncResult<SavedSite | null>, "reload">;

function stateFromEntry(entry: PublicSiteEntry): PublicSiteState {
  return {
    data: entry.saved,
    status: entry.saved === null ? "empty" : "success",
    error: null,
  };
}

function initialState(): PublicSiteState {
  const entry = readPublicSiteCache();
  return entry === null
    ? { data: null, status: "loading", error: null }
    : stateFromEntry(entry);
}

/** Show the last public snapshot immediately and refresh it while the tab is active. */
export function usePublicSiteContent(): AsyncResult<SavedSite | null> {
  const [state, setState] = useState<PublicSiteState>(initialState);
  const refreshRef = useRef<((force?: boolean) => void) | null>(null);

  useEffect(() => {
    let active = true;
    let pending = false;
    let timer: number | undefined;

    function schedule(retry = false) {
      window.clearTimeout(timer);
      if (!active || document.visibilityState !== "visible") return;
      const entry = readPublicSiteCache();
      const delay = retry || entry === null
        ? 60_000
        : Math.max(1_000, entry.checkedAt + PUBLIC_SITE_FRESH_MS - Date.now());
      timer = window.setTimeout(() => {
        if (document.visibilityState !== "visible") return;
        refresh();
        if (!pending) schedule();
      }, delay);
    }

    const refresh = (force = false) => {
      if (pending) return;
      const entry = readPublicSiteCache();
      if (!force && entry !== null && Date.now() - entry.checkedAt < PUBLIC_SITE_FRESH_MS) return;
      const startedAt = Date.now();
      pending = true;
      let failed = false;
      void import("../services/siteService")
        .then(({ refreshSiteContent }) => refreshSiteContent())
        .then((saved) => {
          if (!active) return;
          const latest = writePublicSiteCache(saved, startedAt);
          setState(stateFromEntry(latest));
        })
        .catch((error: unknown) => {
          if (!active) return;
          failed = true;
          appLog("warn", "content", "refresh-failed");
          const appError: AppError = toAppError(error);
          setState((current) => current.status === "success" || current.status === "empty"
            ? current
            : { data: null, status: "error", error: appError });
        })
        .finally(() => {
          pending = false;
          if (active) schedule(failed);
        });
    };

    refreshRef.current = refresh;
    const unsubscribe = subscribePublicSiteCache(() => {
      const entry = readPublicSiteCache();
      if (entry !== null && active) setState(stateFromEntry(entry));
      if (!pending) schedule();
    });
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refresh();
        if (!pending) schedule();
      } else {
        window.clearTimeout(timer);
      }
    };
    refresh();
    if (!pending) schedule();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      active = false;
      refreshRef.current = null;
      unsubscribe();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  const reload = useCallback(() => {
    setState((current) => current.data !== null
      ? current
      : { data: null, status: "loading", error: null });
    refreshRef.current?.(true);
  }, []);

  return { ...state, reload };
}
