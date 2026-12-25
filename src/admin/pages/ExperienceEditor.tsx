import {
  ArrowDown,
  ArrowUp,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type {
  ExperienceEntry,
  SavedSite,
  SiteContent,
} from "../../types/site";
import { createId } from "../../utils/ids";
import { MAX_EXPERIENCE_ENTRIES } from "../../utils/siteContent";
import {
  buildExperienceEntry,
  experienceFormFromEntry,
  LIMITS,
  MIN_LIMITS,
  normalizeExperienceForm,
  validateExperienceForm,
  type ExperienceFormValues,
  type FieldErrors,
} from "../../utils/siteValidation";
import { EditorHeader } from "../components/EditorHeader";
import { AdminDialog } from "../components/AdminDialog";
import { TextAreaField, TextField } from "../components/Fields";
import { focusFirstInvalidField } from "../components/formFeedback";
import { useAdminToast } from "../components/Toast";

const EMPTY_FORM: ExperienceFormValues = {
  role: "",
  organization: "",
  organizationUrl: "",
  location: "",
  start: "",
  end: "",
  summary: "",
  highlights: "",
  tags: "",
};

type EditorMode =
  | { kind: "list" }
  | { kind: "form"; entryId: string | null };

interface ExperienceEditorProps {
  site: SiteContent;
  onSaved: (saved: SavedSite) => void;
}

export function ExperienceEditor({ site, onSaved }: ExperienceEditorProps) {
  const [mode, setMode] = useState<EditorMode>({ kind: "list" });
  const [values, setValues] = useState<ExperienceFormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useAdminToast();
  const save = useMutation<SiteContent, SavedSite>(saveSiteContent);
  const busy = save.status === "submitting";

  function setField<K extends keyof ExperienceFormValues>(
    key: K,
    value: ExperienceFormValues[K],
  ): void {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key] !== undefined) {
      setErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
    if (save.status === "error") save.reset();
  }

  function openAdd(): void {
    save.reset();
    setErrors({});
    setValues(EMPTY_FORM);
    setConfirmId(null);
    setMode({ kind: "form", entryId: null });
  }

  function openEdit(entry: ExperienceEntry): void {
    save.reset();
    setErrors({});
    setValues(experienceFormFromEntry(entry));
    setConfirmId(null);
    setMode({ kind: "form", entryId: entry.id });
  }

  function closeForm(): void {
    if (busy) return;
    save.reset();
    setErrors({});
    setMode({ kind: "list" });
  }

  async function persist(
    nextEntries: ExperienceEntry[],
    message: string,
  ): Promise<boolean> {
    if (busy) return false;
    save.reset();
    const result = await save.execute({ ...site, experience: nextEntries });
    if (result.ok) {
      onSaved(result.data);
      toast.show("success", message);
      return true;
    }
    toast.show("error", result.error.message);
    return false;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || mode.kind !== "form") return;

    const normalizedValues = normalizeExperienceForm(values);
    const nextErrors = validateExperienceForm(normalizedValues);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField(formRef.current);
      return;
    }

    const editingId = mode.entryId;
    const entry = buildExperienceEntry(normalizedValues, editingId ?? createId("exp"));
    const nextEntries =
      editingId !== null
        ? site.experience.map((existing) =>
            existing.id === editingId ? entry : existing,
          )
        : [...site.experience, entry];

    save.reset();
    const result = await save.execute({ ...site, experience: nextEntries });
    if (result.ok) {
      onSaved(result.data);
      setMode({ kind: "list" });
      setConfirmId(null);
      toast.show("success", editingId !== null ? "Role updated and published." : "Role added and published.");
    } else {
      const targetIndex = editingId === null
        ? nextEntries.length - 1
        : nextEntries.findIndex((item) => item.id === editingId);
      const prefix = `entry-${targetIndex}-`;
      const mappedErrors: FieldErrors = {};
      for (const [key, message] of Object.entries(result.error.fieldErrors ?? {})) {
        if (key.startsWith(prefix)) mappedErrors[key.slice(prefix.length)] = message;
        else if (key === "experience") mappedErrors.experience = message;
      }
      if (Object.keys(mappedErrors).length > 0) {
        setErrors(mappedErrors);
        focusFirstInvalidField(formRef.current);
      }
      toast.show("error", result.error.message);
    }
  }

  async function handleDelete(entryId: string): Promise<void> {
    const entry = site.experience.find((item) => item.id === entryId);
    const label = entry?.role ?? "Role";
    const ok = await persist(
      site.experience.filter((item) => item.id !== entryId),
      `${label} deleted.`,
    );
    if (ok) setConfirmId(null);
  }

  async function move(index: number, direction: -1 | 1): Promise<void> {
    const target = index + direction;
    if (target < 0 || target >= site.experience.length) return;
    const next = [...site.experience];
    const current = next[index];
    const swap = next[target];
    if (current === undefined || swap === undefined) return;
    next[index] = swap;
    next[target] = current;
    await persist(next, "Order updated.");
  }

  const editingId = mode.kind === "form" ? mode.entryId : null;
  const atLimit = site.experience.length >= MAX_EXPERIENCE_ENTRIES;

  return (
    <section
      aria-labelledby="experience-editor-heading"
      className="panel p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <EditorHeader
          id="experience-editor-heading"
          title="Experience"
          description="Roles appear on the public site in this order. Add, edit, delete, or reorder them — each action saves straight away."
        />
        <button
          type="button"
          className="btn btn-primary btn-sm shrink-0"
          onClick={openAdd}
          disabled={busy || atLimit}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          Add role
        </button>
      </div>

      <AdminDialog
        open={mode.kind === "form"}
        title={editingId !== null ? "Edit role" : "Add role"}
        description={editingId !== null ? "Update this experience entry." : "Add a role to the experience list."}
        closeDisabled={busy}
        onClose={closeForm}
      >
        <form
          ref={formRef}
          onSubmit={(event) => {
            void handleSubmit(event);
          }}
          noValidate
          className="mt-6 space-y-6"
        >
          {errors.experience !== undefined && (
            <p className="rounded-lg border border-red-600/20 bg-red-600/5 px-3.5 py-3 text-sm text-red-700 dark:border-red-400/30 dark:text-red-300" role="alert">
              {errors.experience}
            </p>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="experience-role"
              label="Role"
              required
              minLength={MIN_LIMITS.experienceRole}
              maxLength={LIMITS.experienceRole}
              value={values.role}
              error={errors.role}
              disabled={busy}
              placeholder="Software Engineer"
              onChange={(value) => setField("role", value)}
            />
            <TextField
              id="experience-organization"
              label="Organization"
              required
              minLength={MIN_LIMITS.organization}
              maxLength={LIMITS.organization}
              value={values.organization}
              error={errors.organization}
              disabled={busy}
              placeholder="Company Name"
              onChange={(value) => setField("organization", value)}
            />
            <TextField
              id="experience-organization-url"
              label="Organization URL"
              type="url"
              inputMode="url"
              minLength={MIN_LIMITS.url}
              maxLength={LIMITS.url}
              value={values.organizationUrl}
              error={errors.organizationUrl}
              disabled={busy}
              placeholder="https://example.com"
              hint="Optional. Makes the organization name a link."
              onChange={(value) => setField("organizationUrl", value)}
            />
            <TextField
              id="experience-location"
              label="Location"
              minLength={MIN_LIMITS.experienceLocation}
              maxLength={LIMITS.experienceLocation}
              value={values.location}
              error={errors.location}
              disabled={busy}
              placeholder="Remote / Kathmandu, Nepal"
              onChange={(value) => setField("location", value)}
            />
            <TextField
              id="experience-start"
              label="Start"
              required
              minLength={MIN_LIMITS.period}
              maxLength={LIMITS.period}
              value={values.start}
              error={errors.start}
              disabled={busy}
              placeholder="2024"
              onChange={(value) => setField("start", value)}
            />
            <TextField
              id="experience-end"
              label="End"
              required
              minLength={MIN_LIMITS.period}
              maxLength={LIMITS.period}
              value={values.end}
              error={errors.end}
              disabled={busy}
              placeholder="Present"
              onChange={(value) => setField("end", value)}
            />
            <div className="sm:col-span-2">
              <TextAreaField
                id="experience-summary"
                label="Summary"
                minLength={MIN_LIMITS.summary}
                maxLength={LIMITS.summary}
                rows={4}
                value={values.summary}
                error={errors.summary}
                disabled={busy}
                placeholder="What you build, the problems you solve, and how you work with the team."
                onChange={(value) => setField("summary", value)}
              />
            </div>
            <div className="sm:col-span-2">
              <TextAreaField
                id="experience-highlights"
                label="Highlights"
                minLength={MIN_LIMITS.highlight}
                maxLength={LIMITS.highlight * LIMITS.highlightsPerRole + LIMITS.highlightsPerRole - 1}
                rows={4}
                value={values.highlights}
                error={errors.highlights}
                disabled={busy}
                placeholder={"Shipped a key feature that improved a measurable outcome.\nBuilt and maintained internal tools used by the whole team."}
                hint="Optional. One highlight per line."
                onChange={(value) => setField("highlights", value)}
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                id="experience-tags"
                label="Tags"
                minLength={MIN_LIMITS.tag}
                maxLength={LIMITS.tag * LIMITS.tagsPerRole + LIMITS.tagsPerRole - 1}
                value={values.tags}
                error={errors.tags}
                disabled={busy}
                placeholder="TypeScript, React, Node.js"
                hint="Optional. Comma-separated or one per line."
                onChange={(value) => setField("tags", value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy && (
                <LoaderCircle
                  aria-hidden="true"
                  className="size-4 animate-spin"
                  strokeWidth={1.75}
                />
              )}
              {busy ? "Saving…" : editingId !== null ? "Save role" : "Add role"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={closeForm}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      </AdminDialog>

      <div className="mt-6">
          {site.experience.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">
              No experience entries yet. Add your first role to show it on the
              public site.
            </p>
          ) : (
            <>
              <p className="mb-3 text-xs text-muted-foreground tabular-nums">
                {site.experience.length} of {MAX_EXPERIENCE_ENTRIES} roles
              </p>
              <ol role="list" className="space-y-3">
                {site.experience.map((entry, index) => {
                  const period = [entry.start, entry.end]
                    .filter((part) => part !== "")
                    .join(" — ");
                  const confirming = confirmId === entry.id;

                  return (
                    <li
                      key={entry.id}
                      className="rounded-2xl border border-border p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="break-words text-[0.9375rem] font-semibold leading-snug">
                            {entry.role}
                          </h3>
                          <p className="mt-0.5 break-words text-sm text-muted-foreground">
                            {entry.organization}
                          </p>
                          {(period !== "" ||
                            (entry.location !== undefined &&
                              entry.location !== "")) && (
                            <p className="mt-1 break-words text-xs text-muted-foreground tabular-nums">
                              {[period, entry.location]
                                .filter((part): part is string => part !== undefined && part !== "")
                                .join(" · ")}
                            </p>
                          )}
                        </div>

                        {!confirming && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEdit(entry)}
                              disabled={busy}
                            >
                              <Pencil
                                aria-hidden="true"
                                className="size-3.5"
                                strokeWidth={1.75}
                              />
                              Edit
                              <span className="sr-only"> {entry.role}</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                void move(index, -1);
                              }}
                              disabled={busy || index === 0}
                              aria-label={`Move ${entry.role} up`}
                              title="Move up"
                            >
                              <ArrowUp
                                aria-hidden="true"
                                className="size-4"
                                strokeWidth={1.75}
                              />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                void move(index, 1);
                              }}
                              disabled={busy || index === site.experience.length - 1}
                              aria-label={`Move ${entry.role} down`}
                              title="Move down"
                            >
                              <ArrowDown
                                aria-hidden="true"
                                className="size-4"
                                strokeWidth={1.75}
                              />
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                save.reset();
                                setConfirmId(entry.id);
                              }}
                              disabled={busy}
                            >
                              <Trash2
                                aria-hidden="true"
                                className="size-3.5"
                                strokeWidth={1.75}
                              />
                              Delete
                              <span className="sr-only"> {entry.role}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {confirming && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/60 px-3.5 py-3">
                          <p role="alert" className="text-sm">
                            Delete “{entry.role}” at {entry.organization}? This
                            can’t be undone.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                void handleDelete(entry.id);
                              }}
                              disabled={busy}
                            >
                              {busy ? "Deleting…" : "Delete role"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setConfirmId(null)}
                              disabled={busy}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          {atLimit && (
            <p className="field-hint mt-4">
              You’ve reached the limit of {MAX_EXPERIENCE_ENTRIES} roles.
            </p>
          )}
      </div>
    </section>
  );
}
