import { Link as LinkIcon, LoaderCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { SavedSite, SiteContent } from "../../types/site";
import { createId } from "../../utils/ids";
import { MAX_SOCIAL_LINKS } from "../../utils/siteContent";
import { validateSocials, type FieldErrors } from "../../utils/siteValidation";
import { Alert } from "../components/Alert";
import { EditorHeader } from "../components/EditorHeader";
import { TextField } from "../components/Fields";

interface SocialRow {
  uid: string;
  label: string;
  href: string;
}

function rowsFromSite(site: SiteContent): SocialRow[] {
  return site.socials.map((social) => ({
    uid: createId("social"),
    label: social.label,
    href: social.href,
  }));
}

interface SocialsEditorProps {
  site: SiteContent;
  onSaved: (saved: SavedSite) => void;
}

export function SocialsEditor({ site, onSaved }: SocialsEditorProps) {
  const [rows, setRows] = useState<SocialRow[]>(() => rowsFromSite(site));
  const [errors, setErrors] = useState<FieldErrors>({});
  const save = useMutation<SiteContent, SavedSite>(saveSiteContent);
  const busy = save.status === "submitting";

  const comparableRows = rows
    .map(({ label, href }) => ({ label: label.trim(), href: href.trim() }))
    .filter(({ label, href }) => label !== "" || href !== "");
  const dirty = JSON.stringify(comparableRows) !== JSON.stringify(site.socials);

  function clearFeedback(): void {
    if (save.status === "error" || save.status === "success") save.reset();
  }

  function updateRow(uid: string, patch: Partial<Pick<SocialRow, "label" | "href">>): void {
    setRows((current) =>
      current.map((row) => (row.uid === uid ? { ...row, ...patch } : row)),
    );
    if (Object.keys(errors).length > 0) setErrors({});
    clearFeedback();
  }

  function addRow(): void {
    if (rows.length >= MAX_SOCIAL_LINKS) return;
    setRows((current) => [
      ...current,
      { uid: createId("social"), label: "", href: "" },
    ]);
    setErrors({});
    clearFeedback();
  }

  function removeRow(uid: string): void {
    setRows((current) => current.filter((row) => row.uid !== uid));
    setErrors({});
    clearFeedback();
  }

  function handleReset(): void {
    setRows(rowsFromSite(site));
    setErrors({});
    save.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;

    const nextErrors = validateSocials(
      rows.map(({ label, href }) => ({ label, href })),
    );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = await save.execute({ ...site, socials: comparableRows });
    if (result.ok) {
      onSaved(result.data);
      setRows(rowsFromSite(result.data.site));
    }
  }

  return (
    <section aria-labelledby="socials-editor-heading" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <EditorHeader
          id="socials-editor-heading"
          title="social links"
          description="Links shown under the hero actions and in the footer. They open in a new tab."
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0"
          onClick={addRow}
          disabled={busy || rows.length >= MAX_SOCIAL_LINKS}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add link
        </button>
      </div>

      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        noValidate
        className="mt-6 space-y-5"
      >
        {save.error !== null && <Alert tone="error">{save.error.message}</Alert>}
        {save.status === "success" && (
          <Alert tone="success" onDismiss={save.reset}>
            Social links saved. The public site shows these changes on its next
            load.
          </Alert>
        )}

        {rows.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
            No social links yet. Add one to show it on the public site.
          </p>
        ) : (
          <ol role="list" className="space-y-4">
            {rows.map((row, index) => {
              const labelError = errors[`social-${index}-label`];
              const hrefError = errors[`social-${index}-href`];
              const linkNumber = index + 1;

              return (
                <li
                  key={row.uid}
                  className="rounded-2xl border border-border p-4 sm:p-5"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <LinkIcon
                        aria-hidden="true"
                        className="size-3.5 text-muted-foreground"
                        strokeWidth={1.75}
                      />
                      Link {linkNumber}
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeRow(row.uid)}
                      disabled={busy}
                    >
                      <Trash2
                        aria-hidden="true"
                        className="size-3.5"
                        strokeWidth={1.75}
                      />
                      Remove
                      <span className="sr-only">
                        {" "}
                        link {linkNumber}
                        {row.label.trim() !== "" ? ` (${row.label.trim()})` : ""}
                      </span>
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
                    <TextField
                      id={`social-${row.uid}-label`}
                      label="Label"
                      required
                      value={row.label}
                      error={labelError}
                      disabled={busy}
                      placeholder="GitHub"
                      onChange={(value) => updateRow(row.uid, { label: value })}
                    />
                    <TextField
                      id={`social-${row.uid}-href`}
                      label="URL"
                      type="url"
                      inputMode="url"
                      required
                      value={row.href}
                      error={hrefError}
                      disabled={busy}
                      placeholder="https://github.com/username"
                      onChange={(value) => updateRow(row.uid, { href: value })}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 animate-spin"
                strokeWidth={1.75}
              />
            )}
            {busy ? "Saving…" : "Save links"}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
            disabled={busy || !dirty}
          >
            <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.75} />
            Reset changes
          </button>
          {dirty && !busy && (
            <span role="status" className="text-xs text-muted-foreground">
              Unsaved changes
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
