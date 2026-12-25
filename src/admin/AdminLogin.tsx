import { ArrowLeft, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";

import { isEmulatorMode } from "../config/firebase";
import { useAuth } from "../hooks/useAuth";
import { isAppError } from "../utils/firebaseErrors";
import {
  emailError,
  requiredError,
  type FieldErrors,
} from "../utils/siteValidation";
import { Alert } from "./components/Alert";
import { TextField } from "./components/Fields";

/**
 * /admin sign-in screen. Sign-in proves identity; admin authorization is
 * verified separately by AuthProvider before the workspace renders.
 */
export function AdminLogin() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);

    const errors: FieldErrors = {};
    const emailProblem = emailError("Email", email);
    const passwordProblem = requiredError("Password", password);
    if (emailProblem !== null) errors.email = emailProblem;
    if (passwordProblem !== null) errors.password = passwordProblem;
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      // On success AuthProvider transitions the gate away from this screen.
    } catch (error) {
      setFormError(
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
          <p className="font-serif text-3xl font-bold lowercase leading-none tracking-tight">
            admin<span aria-hidden="true">.</span>
          </p>
          <h1 className="mt-7 font-serif text-2xl font-bold lowercase tracking-tight">
            sign in
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Manage the bio, hero images, links, and experience shown on the
            public portfolio.
          </p>

          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
            noValidate
            className="mt-7 space-y-5"
          >
            {formError !== null && <Alert tone="error">{formError}</Alert>}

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
                if (formError !== null) setFormError(null);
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
                if (formError !== null) setFormError(null);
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
            className="inline-flex min-h-10 items-center gap-1.5 rounded-sm px-2 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            Back to public site
          </a>
        </p>
      </div>
    </main>
  );
}
