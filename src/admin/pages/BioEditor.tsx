import { LoaderCircle, RotateCcw } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";

import { useMutation } from "../../hooks/useMutation";
import { saveSiteContent } from "../../services/siteService";
import type { SavedSite, SiteContent } from "../../types/site";
import {
  applyBioForm,
  bioFormFromSite,
  LIMITS,
  MIN_LIMITS,
  normalizeBioForm,
  validateBioForm,
  type BioFormValues,
  type FieldErrors,
} from "../../utils/siteValidation";
import { EditorHeader } from "../components/EditorHeader";
import { TextAreaField, TextField } from "../components/Fields";
import { focusFirstInvalidField } from "../components/formFeedback";
import { MediaUploadField } from "../components/MediaUploadField";
import { useAdminToast } from "../components/Toast";

interface BioEditorProps {
  site: SiteContent;
  onSaved: (saved: SavedSite) => void;
}

export function BioEditor({ site, onSaved }: BioEditorProps) {
  const [values, setValues] = useState<BioFormValues>(() => bioFormFromSite(site));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [activeUploads, setActiveUploads] = useState(0);
  const [mediaResetKey, setMediaResetKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const toast = useAdminToast();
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
    setMediaResetKey((current) => current + 1);
    save.reset();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy) return;

    const normalizedValues = normalizeBioForm(values);
    const nextErrors = validateBioForm(normalizedValues);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField(formRef.current);
      return;
    }

    const result = await save.execute(applyBioForm(site, normalizedValues));
    if (result.ok) {
      onSaved(result.data);
      setValues(bioFormFromSite(result.data.site));
      toast.show("success", "Profile saved and published.");
    } else {
      const fieldErrors: FieldErrors = {};
      for (const [key, message] of Object.entries(result.error.fieldErrors ?? {})) {
        const field = key.startsWith("bio-") ? key.slice(4) : key;
        if (field in values) fieldErrors[field] = message;
      }
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        focusFirstInvalidField(formRef.current);
      }
      toast.show("error", result.error.message);
    }
  }

  return (
    <section aria-labelledby="bio-editor-heading" className="panel p-5 sm:p-6">
      <EditorHeader
        id="bio-editor-heading"
        title="Profile"
        description="Edit the public profile and contact details. Saving publishes changes right away."
      />

      <form
        ref={formRef}
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        noValidate
        className="mt-6 space-y-6"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            id="bio-name"
            label="Name"
            required
            minLength={MIN_LIMITS.name}
            maxLength={LIMITS.name}
            value={values.name}
            error={errors.name}
            disabled={busy}
            hint="Shown at the top of the portfolio and in the footer."
            onChange={(value) => setField("name", value)}
          />
          <TextField
            id="bio-role"
            label="Role"
            required
            minLength={MIN_LIMITS.role}
            maxLength={LIMITS.role}
            value={values.role}
            error={errors.role}
            disabled={busy}
            placeholder="Software Engineer"
            onChange={(value) => setField("role", value)}
          />
          <TextField
            id="bio-location"
            label="Location"
            minLength={MIN_LIMITS.location}
            maxLength={LIMITS.location}
            value={values.location}
            error={errors.location}
            disabled={busy}
            placeholder="Nepal"
            hint="Shown with your role. Leave blank to hide."
            onChange={(value) => setField("location", value)}
          />
          <TextField
            id="bio-email"
            label="Email"
            type="email"
            minLength={MIN_LIMITS.email}
            maxLength={LIMITS.email}
            inputMode="email"
            autoComplete="email"
            value={values.email}
            error={errors.email}
            disabled={busy}
            placeholder="hello@example.com"
            hint="Visitors can use this to contact you. Leave blank to hide."
            onChange={(value) => setField("email", value)}
          />
          <div className="sm:col-span-2">
            <TextAreaField
              id="bio-intro"
              label="Introduction"
              required
              minLength={MIN_LIMITS.intro}
              maxLength={LIMITS.intro}
              rows={5}
              value={values.intro}
              error={errors.intro}
              disabled={busy}
              hint="A short introduction shown on the home page."
              onChange={(value) => setField("intro", value)}
            />
          </div>
          <div className="space-y-3 sm:col-span-2">
            <MediaUploadField
              key={`profile-photo-${mediaResetKey}`}
              id="bio-profile-photo-upload"
              label="Portfolio portrait"
              category="profile"
              accept="image/jpeg,image/png,image/webp,image/avif"
              value={values.profilePhotoKey}
              fieldError={errors.profilePhotoKey}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onUploaded={(value) => setField("profilePhotoKey", value)}
              onClear={() => setField("profilePhotoKey", "")}
            />
            <p className="field-hint -mt-2">Shown beside your introduction on the home page.</p>
            <MediaUploadField
              key={`passport-photo-${mediaResetKey}`}
              id="bio-passport-photo-upload"
              label="Passport-size photo"
              category="passport"
              accept="image/jpeg,image/png,image/webp,image/avif"
              previewShape="passport"
              value={values.passportPhotoKey}
              fieldError={errors.passportPhotoKey}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onUploaded={(value) => setField("passportPhotoKey", value)}
              onClear={() => setField("passportPhotoKey", "")}
            />
            <p className="field-hint -mt-2">For forms and printing.</p>
            <MediaUploadField
              key={`cv-${mediaResetKey}`}
              id="bio-resume-upload"
              label="CV (PDF)"
              category="resume"
              accept="application/pdf"
              preview="document"
              value={values.resumeKey}
              fieldError={errors.resumeKey}
              disabled={save.status === "submitting"}
              onUploadingChange={(uploading) => setActiveUploads((count) => Math.max(0, count + (uploading ? 1 : -1)))}
              onUploaded={(value) => setField("resumeKey", value)}
              onClear={() => setField("resumeKey", "")}
            />
            <p className="field-hint">Choose another file to replace one. Save profile to publish changes. Clearing a file removes it from the site but keeps the stored copy.</p>
          </div>
          <TextField
            id="bio-footer-note"
            label="Footer note"
            minLength={MIN_LIMITS.footerNote}
            maxLength={LIMITS.footerNote}
            value={values.footerNote}
            error={errors.footerNote}
            disabled={busy}
            placeholder="Simple, useful software."
            hint="Short tagline beside your name in the footer."
            onChange={(value) => setField("footerNote", value)}
          />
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
            {busy ? "Saving…" : "Save profile"}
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
