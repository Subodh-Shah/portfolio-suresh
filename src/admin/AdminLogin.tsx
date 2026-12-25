import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { isEmulatorMode } from "../config/firebase";
import { useAuth } from "../hooks/useAuth";
import { isAppError } from "../utils/firebaseErrors";
import {
  emailError,
  requiredError,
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useAdminToast();

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    const errors: FieldErrors = {};
    const emailProblem = emailError("Email", email);
    const passwordProblem = requiredError("Password", password);
    if (emailProblem !== null) errors.email = emailProblem;
    if (passwordProblem !== null) errors.password = passwordProblem;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      focusFirstInvalidField(formRef.current);
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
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
              type="password"
              autoComplete="current-password"
              required
              value={password}
              error={fieldErrors.password}
              disabled={submitting}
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

          {isEmulatorMode && (
            <div className="mt-6 rounded-xl border border-dashed border-border px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">Local emulator mode</p>
              <p className="mt-1">
                Run <code className="font-mono text-foreground">npm run seed:emulator</code>{" "}
                with the emulators running, then sign in with{" "}
                <code className="font-mono text-foreground">admin@example.com</code>{" "}
                and{" "}
                <code className="font-mono text-foreground">portfolio123</code>.
                Seed credentials are local-only.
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
