import { Link as LinkIcon, LoaderCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { SavedSite, SiteContent } from "../../types/site";
import { createId } from "../../utils/ids";
import { MAX_SOCIAL_LINKS } from "../../utils/siteContent";
import {
  LIMITS,
  MIN_LIMITS,
  normalizeSocialRows,
  validateSocials,
  type FieldErrors,
} from "../../utils/siteValidation";
import { AdminDialog } from "../components/AdminDialog";
import { EditorHeader } from "../components/EditorHeader";
import { TextField } from "../components/Fields";
import { focusFirstInvalidField } from "../components/formFeedback";
import { useAdminToast } from "../components/Toast";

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
  const [draft, setDraft] = useState<Pick<SocialRow, "label" | "href"> | null>(null);
  const [draftErrors, setDraftErrors] = useState<FieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useAdminToast();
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
    const rowIndex = rows.findIndex((row) => row.uid === uid);
    if (rowIndex >= 0) {
      setErrors((current) => {
        const next = { ...current };
        if (patch.label !== undefined) delete next[`social-${rowIndex}-label`];
        if (patch.href !== undefined) delete next[`social-${rowIndex}-href`];
        delete next.socials;
        return next;
      });
    }
    clearFeedback();
  }

  function openAddDialog(): void {
    if (rows.length >= MAX_SOCIAL_LINKS) return;
    setDraft({ label: "", href: "" });
    setDraftErrors({});
    clearFeedback();
  }

  function closeAddDialog(): void {
    setDraft(null);
    setDraftErrors({});
  }

  function updateDraft(patch: Partial<Pick<SocialRow, "label" | "href">>): void {
    setDraft((current) => current === null ? null : { ...current, ...patch });
    setDraftErrors((current) => {
      const next = { ...current };
      if (patch.label !== undefined) delete next.label;
      if (patch.href !== undefined) delete next.href;
      return next;
    });
  }

  function addDraftToList(): void {
    if (draft === null || rows.length >= MAX_SOCIAL_LINKS) return;
    const normalized = normalizeSocialRows([...rows.map(({ label, href }) => ({ label, href })), draft]);
    const lastIndex = normalized.length - 1;
    const validation = validateSocials(normalized);
    const nextErrors: FieldErrors = {};
    if (validation[`social-${lastIndex}-label`] !== undefined) {
      nextErrors.label = validation[`social-${lastIndex}-label`];
    }
    if (validation[`social-${lastIndex}-href`] !== undefined) {
      nextErrors.href = validation[`social-${lastIndex}-href`];
    }
    if (Object.keys(nextErrors).length > 0) {
      setDraftErrors(nextErrors);
      return;
    }

    const item = normalized[lastIndex];
    if (item === undefined) return;
    setRows((current) => [...current, { uid: createId("social"), ...item }]);
    setErrors({});
    closeAddDialog();
    toast.show("info", "Link added to your draft. Save links to publish it.");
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

    const normalizedRows = normalizeSocialRows(rows.map(({ label, href }) => ({ label, href })));
    const nextErrors = validateSocials(normalizedRows);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField(formRef.current);
      return;
    }

    const nextSocials = normalizedRows.filter(({ label, href }) => label !== "" || href !== "");
    const payloadRowIndexes = normalizedRows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.label !== "" || row.href !== "")
      .map(({ index }) => index);
    const result = await save.execute({ ...site, socials: nextSocials });
    if (result.ok) {
      onSaved(result.data);
      setRows(rowsFromSite(result.data.site));
      toast.show("success", "Social links saved and published.");
    } else {
      const fieldErrors = result.error.fieldErrors ?? {};
      const mappedErrors: FieldErrors = {};
      for (const [key, message] of Object.entries(fieldErrors)) {
        if (key === "socials") {
          mappedErrors.socials = message;
          continue;
        }
        const match = /^social-(\d+)-(label|href)$/.exec(key);
        const rowIndex = match === null ? undefined : payloadRowIndexes[Number(match[1])];
        if (match !== null && rowIndex !== undefined) {
          mappedErrors[`social-${rowIndex}-${match[2]}`] = message;
        }
      }
      if (Object.keys(mappedErrors).length > 0) {
        setErrors(mappedErrors);
        focusFirstInvalidField(formRef.current);
      }
      toast.show("error", result.error.message);
    }
  }

  return (
    <section aria-labelledby="socials-editor-heading" className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <EditorHeader
          id="socials-editor-heading"
          title="Social links"
          description="Links shown under the hero actions and in the footer. They open in a new tab."
        />
        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0"
          onClick={openAddDialog}
          disabled={busy || rows.length >= MAX_SOCIAL_LINKS}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add link
        </button>
      </div>

      <form
        ref={formRef}
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        noValidate
        className="mt-6 space-y-5"
      >
        {errors.socials !== undefined && (
          <p className="rounded-lg border border-red-600/20 bg-red-600/5 px-3.5 py-3 text-sm text-red-700 dark:border-red-400/30 dark:text-red-300" role="alert">
            {errors.socials}
          </p>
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
                      minLength={MIN_LIMITS.socialLabel}
                      maxLength={LIMITS.socialLabel}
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
                      minLength={MIN_LIMITS.url}
                      maxLength={LIMITS.url}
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
      <AdminDialog
        open={draft !== null}
        title="Add a social link"
        description="Add a label and full URL. It will join your draft list; save links to publish it."
        onClose={closeAddDialog}
      >
        {draft !== null && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              addDraftToList();
            }}
            noValidate
            className="space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
              <TextField
                id="new-social-label"
                label="Label"
                required
                minLength={MIN_LIMITS.socialLabel}
                maxLength={LIMITS.socialLabel}
                value={draft.label}
                error={draftErrors.label}
                placeholder="GitHub"
                onChange={(value) => updateDraft({ label: value })}
              />
              <TextField
                id="new-social-href"
                label="URL"
                type="url"
                inputMode="url"
                required
                minLength={MIN_LIMITS.url}
                maxLength={LIMITS.url}
                value={draft.href}
                error={draftErrors.href}
                placeholder="https://github.com/username"
                onChange={(value) => updateDraft({ href: value })}
              />
            </div>
            <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
              <button type="button" className="btn btn-secondary" onClick={closeAddDialog}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Add link
              </button>
            </div>
          </form>
        )}
      </AdminDialog>
    </section>
  );
}
