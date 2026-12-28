type Level = "info" | "warn" | "error";
export interface LogEntry {
  time: string;
  level: Level;
  area: string;
  event: string;
  status?: number;
}

// Callers supply fixed event names only. Keep URLs, file names and user data out.
const entries: LogEntry[] = [];
const lastConsoleEvent = new Map<string, number>();
export function appLog(level: Level, area: string, event: string, status?: number): void {
  const now = Date.now();
  const entry: LogEntry = {
    time: new Date(now).toISOString(), level, area, event,
    ...(status !== undefined && Number.isInteger(status) && status >= 100 && status <= 599 ? { status } : {}),
  };
  entries.push(entry);
  if (entries.length > 100) entries.shift();
  const key = `${level}:${area}:${event}:${entry.status ?? ""}`;
  if (now - (lastConsoleEvent.get(key) ?? 0) < 60_000) return;
  if (lastConsoleEvent.size >= 100) lastConsoleEvent.clear();
  lastConsoleEvent.set(key, now);
  if (level === "error") console.error("[portfolio]", entry);
  else if (level === "warn") console.warn("[portfolio]", entry);
}

export function getAppLogs(): readonly LogEntry[] { return [...entries]; }
export function installAppLogging(): void {
  window.addEventListener("error", () => appLog("error", "window", "uncaught-error"));
  window.addEventListener("unhandledrejection", () => appLog("error", "window", "unhandled-rejection"));
  Object.assign(window, { portfolioLogs: getAppLogs });
}
