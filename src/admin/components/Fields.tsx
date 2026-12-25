import { clsx } from "clsx";
import type { ReactNode } from "react";

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  children: (describedBy: string | undefined, hasError: boolean) => ReactNode;
}

function FieldShell({
  id,
  label,
  error,
  hint,
  required = false,
  className,
  children,
}: FieldShellProps) {
  const hasError = error !== undefined && error !== "";
  const describedBy =
    [hint !== undefined ? `${id}-hint` : null, hasError ? `${id}-error` : null]
      .filter((value): value is string => value !== null)
      .join(" ") || undefined;

  return (
    <div className={clsx("min-w-0", className)}>
      <label htmlFor={id} className="field-label mb-1.5">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-0.5 text-muted-foreground">
            *
          </span>
        )}
      </label>
      {children(describedBy, hasError)}
      {hint !== undefined && (
        <p id={`${id}-hint`} className="field-hint mt-1.5">
          {hint}
        </p>
      )}
      {hasError && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 text-xs leading-relaxed text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}

interface CommonFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
  disabled?: boolean;
  className?: string;
}

interface TextFieldProps extends CommonFieldProps {
  type?: "text" | "email" | "url" | "password";
  autoComplete?: string;
  inputMode?: "text" | "email" | "url" | "numeric";
  trailingAction?: ReactNode;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  placeholder,
  minLength,
  maxLength,
  disabled,
  className,
  type = "text",
  autoComplete,
  inputMode,
  trailingAction,
}: TextFieldProps) {
  const hasTrailingAction = trailingAction !== undefined && trailingAction !== null;

  return (
    <FieldShell
      id={id}
      label={label}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      {(describedBy, hasError) => (
        <div className={hasTrailingAction ? "relative" : undefined}>
          <input
            id={id}
            name={id}
            type={type}
            className={clsx("field-input", hasTrailingAction && "pr-14")}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            minLength={minLength}
            maxLength={maxLength}
            disabled={disabled}
            autoComplete={autoComplete}
            inputMode={inputMode}
            required={required}
            aria-invalid={hasError || undefined}
            aria-describedby={describedBy}
          />
          {hasTrailingAction && (
            <div className="absolute top-1/2 right-1 z-10 -translate-y-1/2">
              {trailingAction}
            </div>
          )}
        </div>
      )}
    </FieldShell>
  );
}

interface TextAreaFieldProps extends CommonFieldProps {
  rows?: number;
}

export function TextAreaField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  required,
  placeholder,
  minLength,
  maxLength,
  disabled,
  className,
  rows = 4,
}: TextAreaFieldProps) {
  return (
    <FieldShell
      id={id}
      label={label}
      error={error}
      hint={hint}
      required={required}
      className={className}
    >
      {(describedBy, hasError) => (
        <textarea
          id={id}
          name={id}
          className="field-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          disabled={disabled}
          rows={rows}
          required={required}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
        />
      )}
    </FieldShell>
  );
}
