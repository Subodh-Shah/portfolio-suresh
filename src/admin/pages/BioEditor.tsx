import { LoaderCircle, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { SavedSite, SiteContent } from "../../types/site";
import { mediaUrl } from "../../utils/media";
import {
  applyBioForm,
  bioFormFromSite,
  validateBioForm,
  type BioFormValues,
  type FieldErrors,
} from "../../utils/siteValidation";
import { Alert } from "../components/Alert";
import { EditorHeader } from "../components/EditorHeader";
import { TextAreaField, TextField } from "../components/Fields";
import { MediaUploadField } from "../components/MediaUploadField";

interface BioEditorProps {
  site: SiteContent;
  onSaved: (saved: SavedSite) => void;
}

export function BioEditor({ site, onSaved }: BioEditorProps) {
  const [values, setValues] = useState<BioFormValues>(() => bioFormFromSite(site));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [activeUploads, setActiveUploads] = useState(0);
  const save = useMutation<SiteContent, SavedSite>(saveSiteContent);
  const busy = save.status === "submitting" || activeUploads > 0;

  const savedValues = bioFormFromSite(site);
  const dirty = (Object.keys(values) as (keyof BioFormValues)[]).some(
    (key) => values[key] !== savedValues[key],
  );

  function setField<K extends keyof BioFormValues>(
    key: K,
    value: BioFormValues[K],
  ): void {
    setValues((current) => ({ ...current, [key]: value }));
    if (errors[key] !== undefined) {
      setErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
    if (save.status === "error" || save.status === "success") save.reset();
  }

  function handleReset(): void {
    setValues(bioFormFromSite(site));
    setErrors({});
    save.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;

    const nextErrors = validateBioForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const result = await save.execute(applyBioForm(site, values));
    if (result.ok) {
      onSaved(result.data);
      setValues(bioFormFromSite(result.data.site));
    }
  }

  const resumeResolved = mediaUrl(values.resumeKey);

  return (
    <section aria-labelledby="bio-editor-heading" className="panel p-5 sm:p-6">
      <EditorHeader
        id="bio-editor-heading"
        title="Profile and contact"
        description="Manage the portrait shown on the portfolio and the personal records people can download."
      />

      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        noValidate
        className="mt-6 space-y-6"
      >
        {save.error !== null && <Alert tone="error">{save.error.message}</Alert>}
        {save.status === "success" && (
          <Alert tone="success" onDismiss={save.reset}>
            Bio saved. The public site shows these changes on its next load.
          </Alert>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="bio-name"
            label="Name"
            required
            value={values.name}
            error={errors.name}
            disabled={busy}
            hint="The header and footer use the first word; the hero greets with it."
            onChange={(value) => setField("name", value)}
          />
          <TextField
            id="bio-role"
            label="Role"
            required
            value={values.role}
            error={errors.role}
            disabled={busy}
            placeholder="Software Engineer"
            onChange={(value) => setField("role", value)}
          />
          <TextField
            id="bio-location"
            label="Location"
            value={values.location}
            error={errors.location}
            disabled={busy}
            placeholder="Nepal"
            hint="Shown after the role as “from …”. Leave blank to hide."
            onChange={(value) => setField("location", value)}
          />
          <TextField
            id="bio-email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={values.email}
            error={errors.email}
            disabled={busy}
            placeholder="hello@example.com"
            hint="Shows the “Get in touch” button. Leave blank to hide."
            onChange={(value) => setField("email", value)}
          />
          <div className="sm:col-span-2">
            <TextAreaField
              id="bio-intro"
              label="Intro"
              required
              rows={5}
              value={values.intro}
              error={errors.intro}
              disabled={busy}
              hint="Hero bio paragraph. Also used as the page meta description."
              onChange={(value) => setField("intro", value)}
            />
          </div>
          <div className="space-y-3 sm:col-span-2">
            <MediaUploadField
              id="bio-profile-photo-upload"
              label="Profile photo"
              category="profile"
              accept="image/jpeg,image/png,image/webp,image/avif"
              value={values.profilePhotoKey}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onUploaded={(value) => setField("profilePhotoKey", value)}
              onClear={() => setField("profilePhotoKey", "")}
            />
            <p className="field-hint -mt-2">This portrait appears in the main portfolio photo stack.</p>
            <MediaUploadField
              id="bio-passport-photo-upload"
              label="Passport-size photo"
              category="passport"
              accept="image/jpeg,image/png,image/webp,image/avif"
              previewShape="passport"
              value={values.passportPhotoKey}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onUploaded={(value) => setField("passportPhotoKey", value)}
              onClear={() => setField("passportPhotoKey", "")}
            />
            <p className="field-hint -mt-2">Keep a separate passport-size image for applications and printing. Visitors can download it from the Records section.</p>
            <MediaUploadField
              id="bio-resume-upload"
              label="CV or resume (PDF)"
              category="resume"
              accept="application/pdf"
              preview="document"
              value={values.resumeKey}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onUploaded={(value) => setField("resumeKey", value)}
              onClear={() => setField("resumeKey", "")}
            />
            {(errors.profilePhotoKey || errors.passportPhotoKey || errors.resumeKey) && (
              <p className="text-xs text-destructive" role="alert">
                {errors.profilePhotoKey ?? errors.passportPhotoKey ?? errors.resumeKey}
              </p>
            )}
            <p className="field-hint">Choose a new file to replace one. Clear a file only when you want it removed from the portfolio.</p>
          </div>
          <TextField
            id="bio-footer-note"
            label="Footer note"
            value={values.footerNote}
            error={errors.footerNote}
            disabled={busy}
            placeholder="Simple, useful software."
            hint="Short tagline beside your name in the footer."
            onChange={(value) => setField("footerNote", value)}
          />
        </div>

        {values.resumeKey.trim() !== "" && resumeResolved === null && (
          <p className="field-hint">
            This relative key can’t resolve yet — set VITE_MEDIA_BASE_URL so
            the CV link appears on the public site.
          </p>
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
            {busy ? "Saving…" : "Save bio"}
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
