import { ArrowLeft, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { isEmulatorMode } from "../config/firebase";
import { useAuth } from "../hooks/useAuth";
import { isAppError } from "../utils/firebaseErrors";
import {
  LIMITS,
  MAX_LOGIN_PASSWORD_LENGTH,
  MIN_LIMITS,
  MIN_LOGIN_PASSWORD_LENGTH,
  validateLoginForm,
  type FieldErrors,
} from "../utils/siteValidation";
import { TextField } from "./components/Fields";
import { focusFirstInvalidField } from "./components/formFeedback";
import { useAdminToast } from "./components/Toast";

/**
 * /admin sign-in screen. Sign-in proves identity; admin authorization is
 * verified separately by AuthProvider before the workspace renders.
 */
export function AdminLogin() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [resetStage, setResetStage] = useState<"closed" | "request" | "code" | "success">("closed");
  const [resetCode, setResetCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useAdminToast();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function requestReset(): Promise<void> {
    setSubmitting(true);
    setResetError("");
    try {
      const response = await fetch("/api/admin/password-reset/request", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const body = await response.json() as { message?: string };
      if (!response.ok) throw new Error(response.status === 429 ? "Please wait before requesting another code." : "Unable to request a reset code. Try again.");
      setResetMessage(body.message ?? "If the account is eligible, a code will be sent.");
      setResetStage("code");
      setCooldown(60);
    } catch (error) {
      setResetError(error instanceof Error ? error.message : "Unable to request a reset code. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function completeReset(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setResetError("");
    try {
      const response = await fetch("/api/admin/password-reset/verify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: resetCode, password: resetPassword }),
      });
      if (!response.ok) throw new Error(response.status === 429 ? "Too many attempts. Wait before trying again." : "The code is invalid or expired, or the password could not be updated.");
      setResetStage("success");
      setResetMessage("Password updated. Sign in with your new password.");
      setPassword("");
      setResetPassword("");
    } catch (error) {
      setResetError(error instanceof Error ? error.message : "Unable to reset password. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    const errors = validateLoginForm(email, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(formRef.current);
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password, rememberMe);
      // On success AuthProvider transitions the gate away from this screen.
    } catch (error) {
      toast.show(
        "error",
        isAppError(error) ? error.message : "Unable to sign in. Please try again.",
      );
      setSubmitting(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="container-page grid min-h-screen place-items-center py-12"
    >
      <div className="w-full max-w-md">
        <div className="panel p-6 sm:p-8">
          <p className="font-serif text-3xl font-bold leading-none tracking-tight">
            Admin<span aria-hidden="true">.</span>
          </p>
          <h1 className="mt-7 font-serif text-2xl font-bold tracking-tight">
            Sign in
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Manage the public profile, photos, links, and experience. Saved
            changes and listed files are visible to visitors.
          </p>

          <form
            ref={formRef}
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
            noValidate
            className="mt-7 space-y-5"
          >
            <TextField
              id="login-email"
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              error={fieldErrors.email}
              disabled={submitting}
              minLength={MIN_LIMITS.email}
              maxLength={LIMITS.email}
              onChange={(value) => {
                setEmail(value);
                if (fieldErrors.email !== undefined) {
                  setFieldErrors((current) => {
                    const next = { ...current };
                    delete next.email;
                    return next;
                  });
                }
              }}
            />

            <TextField
              id="login-password"
              label="Password"
              type={passwordVisible ? "text" : "password"}
              autoComplete="current-password"
              required
              minLength={MIN_LOGIN_PASSWORD_LENGTH}
              maxLength={MAX_LOGIN_PASSWORD_LENGTH}
              value={password}
              error={fieldErrors.password}
              disabled={submitting}
              trailingAction={(
                <button
                  type="button"
                  aria-label={passwordVisible ? "Hide password" : "Show password"}
                  aria-pressed={passwordVisible}
                  aria-controls="login-password"
                  title={passwordVisible ? "Hide password" : "Show password"}
                  disabled={submitting}
                  onClick={(event) => {
                    setPasswordVisible((visible) => !visible);
                    event.currentTarget.focus();
                  }}
                  className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {passwordVisible ? (
                    <EyeOff aria-hidden="true" className="size-4" strokeWidth={1.8} />
                  ) : (
                    <Eye aria-hidden="true" className="size-4" strokeWidth={1.8} />
                  )}
                </button>
              )}
              onChange={(value) => {
                setPassword(value);
                if (fieldErrors.password !== undefined) {
                  setFieldErrors((current) => {
                    const next = { ...current };
                    delete next.password;
                    return next;
                  });
                }
              }}
            />

            <div className="space-y-1">
              <label htmlFor="login-remember-me" className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
                <input
                  id="login-remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  disabled={submitting}
                  onChange={(event) => setRememberMe(event.currentTarget.checked)}
                  className="size-4 rounded border-border accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                />
                Remember me on this browser
              </label>
              <p id="login-remember-hint" className="pl-7 text-xs leading-relaxed text-muted-foreground">
                Leave this off on a shared device. When off, sign-in ends with this browser session.
              </p>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={submitting}
            >
              {submitting && (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                  strokeWidth={1.75}
                />
              )}
              {submitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          {resetStage === "closed" ? (
            <button type="button" className="mt-4 min-h-11 rounded-sm px-2 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { setResetError(""); setResetStage("request"); }}>
              Forgot password?
            </button>
          ) : resetStage === "success" ? (
            <div className="mt-5 rounded-xl border border-border p-4" role="status">
              <p className="text-sm">{resetMessage}</p>
              <button type="button" className="btn btn-secondary mt-3 w-full" onClick={() => setResetStage("closed")}>Return to sign in</button>
            </div>
          ) : (
            <section className="mt-5 rounded-xl border border-border p-4 text-left" aria-labelledby="reset-heading">
              <h2 id="reset-heading" className="font-serif text-lg font-semibold">Reset admin password</h2>
              {resetStage === "request" ? (
                <div className="mt-3 space-y-3">
                  <p className="text-sm leading-relaxed text-muted-foreground">A one-time code will be sent to the configured administrator email if this account is eligible.</p>
                  <button type="button" className="btn btn-primary w-full" disabled={submitting || !email.trim()} onClick={() => { void requestReset(); }}>{submitting ? "Sending…" : "Send one-time code"}</button>
                </div>
              ) : (
                <form className="mt-3 space-y-3" onSubmit={(event) => { void completeReset(event); }}>
                  <p className="text-sm leading-relaxed text-muted-foreground">{resetMessage || "Enter the code sent to the configured administrator email."} The code expires in 10 minutes.</p>
                  <TextField id="reset-code" label="One-time code" type="text" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} value={resetCode} disabled={submitting} onChange={setResetCode} />
                  <TextField id="reset-password" label="New password" type="password" autoComplete="new-password" required minLength={MIN_LOGIN_PASSWORD_LENGTH} maxLength={MAX_LOGIN_PASSWORD_LENGTH} value={resetPassword} disabled={submitting} onChange={setResetPassword} />
                  {resetError && <p className="text-sm text-destructive" role="alert">{resetError}</p>}
                  <button type="submit" className="btn btn-primary w-full" disabled={submitting || resetCode.length !== 6 || resetPassword.length < MIN_LOGIN_PASSWORD_LENGTH}>{submitting ? "Updating…" : "Update password"}</button>
                  <button type="button" className="btn btn-secondary w-full" disabled={submitting || cooldown > 0} onClick={() => { void requestReset(); }}>{cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}</button>
                </form>
              )}
              {resetStage === "request" && resetError && <p className="mt-3 text-sm text-destructive" role="alert">{resetError}</p>}
              <button type="button" className="mt-2 min-h-11 w-full text-sm text-muted-foreground underline underline-offset-4" onClick={() => { setResetStage("closed"); setResetError(""); }}>Cancel</button>
            </section>
          )}

          {isEmulatorMode && (
            <div className="mt-6 rounded-xl border border-dashed border-border px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">Local emulator mode</p>
              <p className="mt-1">
                Create an email/password user in the Auth emulator, then add
                an <code className="font-mono text-foreground">admins/{"{uid}"}</code>{" "}
                document with <code className="font-mono text-foreground">role: "admin"</code>
                in the Firestore emulator.
              </p>
            </div>
          )}
        </div>

        <p className="mt-5 text-center">
          <a
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm px-2 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            Back to public site
          </a>
        </p>
      </div>
    </main>
  );
}
