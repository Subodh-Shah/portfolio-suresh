import { LoaderCircle, LockKeyhole } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { useAuth } from "../../hooks/useAuth";
import { MAX_LOGIN_PASSWORD_LENGTH, MIN_LOGIN_PASSWORD_LENGTH } from "../../utils/siteValidation";
import { TextField } from "../components/Fields";

export function AccountSettings() {
  const { user, signOutUser } = useAuth();
  const email = user?.email ?? "";
  const [codeRequested, setCodeRequested] = useState(false);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function requestCode(): Promise<void> {
    if (!email || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/admin/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json() as { message?: string };
      if (!response.ok) throw new Error(response.status === 429 ? "Please wait before requesting another code." : "Unable to request a reset code. Try again.");
      setMessage(body.message ?? "If this account is eligible, a code will be sent.");
      setCodeRequested(true);
      setCooldown(60);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to request a reset code. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/admin/password-reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, password: newPassword }),
      });
      if (!response.ok) throw new Error(response.status === 429 ? "Too many attempts. Wait before trying again." : "The code is invalid or expired, or the password could not be updated.");
      setMessage("Password updated. Signing out…");
      try {
        await signOutUser();
      } catch {
        // The password is already changed; still send the browser to Admin login.
      }
      window.location.replace("/admin");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update the password. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <section className="panel p-5 sm:p-6" aria-labelledby="account-heading">
      <h2 id="account-heading" className="font-serif text-xl font-semibold">Account settings</h2>
      <p className="mt-2 text-sm text-muted-foreground">Manage sign-in details for this administrator account.</p>
      <dl className="mt-5 border-t border-border pt-4 text-sm">
        <dt className="font-medium">Signed-in email</dt>
        <dd className="mt-1 break-words text-muted-foreground">{email || "Unavailable"}</dd>
      </dl>

      <div className="mt-6 border-t border-border pt-5">
        <h3 className="font-medium">Change password</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Request a one-time code for this account, then use it to set a new password. You’ll be signed out and returned to Admin login.</p>
        {!codeRequested ? (
          <button type="button" className="btn btn-secondary mt-4" disabled={submitting || !email} onClick={() => { void requestCode(); }}>
            {submitting ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : <LockKeyhole aria-hidden="true" className="size-4" />}
            {submitting ? "Sending code…" : "Send one-time code"}
          </button>
        ) : (
          <form className="mt-4 max-w-md space-y-3" onSubmit={(event) => { void changePassword(event); }}>
            <p className="text-sm leading-relaxed text-muted-foreground">{message} The code expires in 10 minutes.</p>
            <TextField id="account-reset-code" label="One-time code" type="text" inputMode="numeric" autoComplete="one-time-code" required minLength={6} maxLength={6} value={code} disabled={submitting} onChange={setCode} />
            <TextField id="account-new-password" label="New password" type="password" autoComplete="new-password" required minLength={MIN_LOGIN_PASSWORD_LENGTH} maxLength={MAX_LOGIN_PASSWORD_LENGTH} value={newPassword} disabled={submitting} onChange={setNewPassword} />
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn btn-primary" disabled={submitting || code.length !== 6 || newPassword.length < MIN_LOGIN_PASSWORD_LENGTH}>
                {submitting && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                {submitting ? "Updating…" : "Update password"}
              </button>
              <button type="button" className="btn btn-secondary" disabled={submitting || cooldown > 0} onClick={() => { void requestCode(); }}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </form>
        )}
        {!codeRequested && error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </div>
    </section>
  );
}
