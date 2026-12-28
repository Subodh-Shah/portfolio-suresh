import { describe, expect, it } from "vitest";

import {
  LIMITS,
  MIN_LIMITS,
  MAX_LOGIN_PASSWORD_LENGTH,
  MIN_LOGIN_PASSWORD_LENGTH,
  MAX_SOCIAL_LINKS,
  buildExperienceEntry,
  isBlank,
  isHttpUrl,
  isMediaReference,
  normalizeBioForm,
  normalizeExperienceForm,
  normalizeHttpUrl,
  normalizeSocialRows,
  parseLines,
  parseTags,
  validateBioForm,
  validateExperienceForm,
  validateImages,
  validateLoginForm,
  validateMediaFiles,
  validateSiteContent,
  validateSocials,
} from "../siteValidation";

const VALID_BIO = {
  name: "Suresh",
  role: "Engineer",
  location: "Nepal",
  intro: "An experienced engineer who builds useful software.",
  email: "",
  profilePhotoKey: "",
  passportPhotoKey: "",
  resumeKey: "",
  footerNote: "",
};

const VALID_EXPERIENCE = {
  role: "Engineer",
  organization: "Org",
  organizationUrl: "",
  location: "",
  start: "2024",
  end: "Present",
  summary: "",
  highlights: "",
  tags: "",
};

describe("string helpers", () => {
  it("isBlank treats whitespace-only strings as blank", () => {
    expect(isBlank("")).toBe(true);
    expect(isBlank("   ")).toBe(true);
    expect(isBlank(null)).toBe(true);
    expect(isBlank(undefined)).toBe(true);
    expect(isBlank("x")).toBe(false);
  });

  it("isHttpUrl accepts only absolute http(s) URLs", () => {
    expect(isHttpUrl("https://example.com")).toBe(true);
    expect(isHttpUrl("http://example.com/a?b=c#d")).toBe(true);
    expect(isHttpUrl("ftp://example.com")).toBe(false);
    expect(isHttpUrl("//example.com")).toBe(false);
    expect(isHttpUrl("example.com")).toBe(false);
    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl("https://exa mple.com")).toBe(false);
    expect(isHttpUrl("https://user:password@example.com")).toBe(false);
  });

  it("normalizes line endings and valid URLs without changing invalid input", () => {
    expect(normalizeHttpUrl("  HTTPS://Example.COM/path  ")).toBe("https://example.com/path");
    expect(normalizeHttpUrl("javascript:alert(1)")).toBe("javascript:alert(1)");
    expect(normalizeBioForm({ ...VALID_BIO, intro: " first\r\nsecond  " }).intro)
      .toBe("first\nsecond");
    expect(normalizeExperienceForm({ ...VALID_EXPERIENCE, summary: " a\r\nb " }).summary)
      .toBe("a\nb");
    expect(normalizeSocialRows([{ label: " GitHub ", href: " https://GITHUB.com/user " }]))
      .toEqual([{ label: "GitHub", href: "https://github.com/user" }]);
  });

  it("isMediaReference accepts safe references and rejects URI schemes", () => {
    expect(isMediaReference("images/portrait.webp")).toBe(true);
    expect(isMediaReference("/media/portrait.webp")).toBe(true);
    expect(isMediaReference("https://cdn.example.com/a.png")).toBe(true);
    expect(isMediaReference("//cdn.example.com/a.png")).toBe(true);
    expect(isMediaReference("data:image/webp;base64,AAAA")).toBe(true);
    expect(isMediaReference("javascript:alert(1)")).toBe(false);
    expect(isMediaReference("mailto:hi@example.com")).toBe(false);
    expect(isMediaReference("")).toBe(false);
    expect(isMediaReference("images/port\nrait.webp")).toBe(false);
    expect(isMediaReference("x".repeat(501))).toBe(false);
  });

  it("parseLines splits on newlines and drops blanks", () => {
    expect(parseLines("a\n\n b \r\nc")).toEqual(["a", "b", "c"]);
    expect(parseLines("")).toEqual([]);
  });

  it("parseTags splits on commas or newlines and dedupes", () => {
    expect(parseTags("ts, react, , ts\nnode")).toEqual([
      "ts",
      "react",
      "node",
    ]);
    expect(parseTags("")).toEqual([]);
  });
});

describe("validateLoginForm", () => {
  it("accepts a valid email and preserves the password exactly", () => {
    expect(validateLoginForm(" admin@example.com ", " ' OR 1=1 -- ")).toEqual({});
  });

  it("requires a valid email and a non-empty password", () => {
    expect(validateLoginForm("not-an-email", "")).toEqual({
      email: "Email must be a valid email address.",
      password: "Password is required.",
    });
  });

  it("enforces the email minimum before checking its format", () => {
    expect(validateLoginForm("a@b.c", "123456").email).toBe(
      `Email must be at least ${MIN_LIMITS.email} characters.`,
    );
  });

  it("rejects passwords shorter than Firebase's minimum", () => {
    expect(validateLoginForm("admin@example.com", "x".repeat(MIN_LOGIN_PASSWORD_LENGTH - 1)))
      .toEqual({ password: `Password must be at least ${MIN_LOGIN_PASSWORD_LENGTH} characters.` });
  });

  it("caps email and password lengths at their Firebase/input limits", () => {
    const errors = validateLoginForm(
      `${"a".repeat(LIMITS.email + 1)}@example.com`,
      "x".repeat(MAX_LOGIN_PASSWORD_LENGTH + 1),
    );
    expect(errors).toEqual({
      email: `Email must be ${LIMITS.email} characters or fewer.`,
      password: `Password must be ${MAX_LOGIN_PASSWORD_LENGTH} characters or fewer.`,
    });
  });
});

describe("validateBioForm", () => {
  it("passes for valid values", () => {
    expect(validateBioForm(VALID_BIO)).toEqual({});
  });

  it("requires name, role, and intro", () => {
    expect(validateBioForm({ ...VALID_BIO, name: " " })).toEqual({
      name: "Name is required.",
    });
    expect(validateBioForm({ ...VALID_BIO, role: "" }).role).toBe(
      "Role is required.",
    );
    expect(validateBioForm({ ...VALID_BIO, intro: " " }).intro).toBe(
      "Intro is required.",
    );
  });

  it("caps field lengths", () => {
    const errors = validateBioForm({ ...VALID_BIO, name: "x".repeat(81) });
    expect(errors.name).toBe("Name must be 80 characters or fewer.");
    expect(
      validateBioForm({ ...VALID_BIO, footerNote: "x".repeat(161) }).footerNote,
    ).toBe("Footer note must be 160 characters or fewer.");
  });

  it("rejects too-short required and optional profile values", () => {
    expect(validateBioForm({ ...VALID_BIO, name: "A" }).name).toBe(
      `Name must be at least ${MIN_LIMITS.name} characters.`,
    );
    expect(validateBioForm({ ...VALID_BIO, intro: "Too brief" }).intro).toBe(
      `Intro must be at least ${MIN_LIMITS.intro} characters.`,
    );
    expect(validateBioForm({ ...VALID_BIO, footerNote: "Hi" }).footerNote).toBe(
      `Footer note must be at least ${MIN_LIMITS.footerNote} characters.`,
    );
    expect(validateBioForm({ ...VALID_BIO, email: "a@b.c" }).email).toBe(
      `Email must be at least ${MIN_LIMITS.email} characters.`,
    );
  });

  it("validates the email format", () => {
    expect(
      validateBioForm({ ...VALID_BIO, email: "not-an-email" }).email,
    ).toBe("Email must be a valid email address.");
    expect(validateBioForm({ ...VALID_BIO, email: "hi@example.com" }).email).toBeUndefined();
  });

  it("rejects unsafe resume keys but accepts media references", () => {
    expect(
      validateBioForm({ ...VALID_BIO, resumeKey: "javascript:alert(1)" })
        .resumeKey,
    ).toBe(
      "Resume key must be a B2 object key, a root-relative path, or an https URL.",
    );
    expect(
      validateBioForm({ ...VALID_BIO, resumeKey: "cv/suresh-cv.pdf" })
        .resumeKey,
    ).toBeUndefined();
  });
});

describe("validateSocials", () => {
  it("requires labels and http(s) URLs and skips blank rows", () => {
    const errors = validateSocials([
      { label: "GitHub", href: "https://github.com/x" },
      { label: "", href: "" },
      { label: "X", href: "javascript:alert(1)" },
      { label: "", href: "https://x.com" },
    ]);
    expect(errors).toEqual({
      "social-2-href": "Enter a full URL starting with http:// or https://.",
      "social-3-label": "Label is required.",
    });
  });

  it("caps the number of social links", () => {
    const rows = Array.from({ length: MAX_SOCIAL_LINKS + 1 }, () => ({
      label: "L",
      href: "https://x.com",
    }));
    expect(validateSocials(rows).socials).toBe(
      `Add at most ${MAX_SOCIAL_LINKS} social links.`,
    );
  });

  it("rejects duplicate social URLs after URL normalization", () => {
    const errors = validateSocials([
      { label: "GitHub", href: "https://github.com/user" },
      { label: "Another label", href: " HTTPS://GITHUB.COM/user/ " },
    ]);
    expect(errors["social-1-href"]).toBe("This URL is already used by another social link.");
  });
});

describe("validateImages", () => {
  it("requires keys and alt text and skips blank rows", () => {
    const errors = validateImages([
      { key: "images/a.webp", alt: "A work photo" },
      { key: "", alt: "Photo" },
      { key: "images/c.webp", alt: "" },
    ]);
    expect(errors).toEqual({
      "image-1-key": "Image key is required.",
      "image-2-alt": "Alt text is required.",
    });
  });

  it("rejects unsafe image keys", () => {
    const errors = validateImages([{ key: "javascript:alert(1)", alt: "A work photo" }]);
    expect(errors["image-0-key"]).toBe(
      "Image key must be a B2 object key, a root-relative path, or an https URL.",
    );
  });

});

describe("validateExperienceForm", () => {
  it("requires role, organization, start, and end", () => {
    const errors = validateExperienceForm({
      ...VALID_EXPERIENCE,
      role: "",
      organization: "",
      start: "",
      end: "",
    });
    expect(errors.role).toBe("Role is required.");
    expect(errors.organization).toBe("Organization is required.");
    expect(errors.start).toBe("Start is required.");
    expect(errors.end).toBe("End is required.");
  });

  it("requires http(s) organization URLs", () => {
    const errors = validateExperienceForm({
      ...VALID_EXPERIENCE,
      organizationUrl: "ftp://example.com",
    });
    expect(errors.organizationUrl).toBe(
      "Enter a full URL starting with http:// or https://.",
    );
  });

  it("enforces sensible minimum lengths for experience fields", () => {
    const errors = validateExperienceForm({
      ...VALID_EXPERIENCE,
      role: "A",
      organizationUrl: "http://x",
      summary: "Too short",
      highlights: "Brief",
    });
    expect(errors.role).toBe(
      `Role must be at least ${MIN_LIMITS.experienceRole} characters.`,
    );
    expect(errors.organizationUrl).toBe(
      `Organization URL must be at least ${MIN_LIMITS.url} characters.`,
    );
    expect(errors.summary).toBe(
      `Summary must be at least ${MIN_LIMITS.summary} characters.`,
    );
    expect(errors.highlights).toBe(
      `Each highlight must be at least ${MIN_LIMITS.highlight} characters.`,
    );
  });

  it("rejects reversed structured periods and keeps free-form legacy periods", () => {
    expect(validateExperienceForm({
      ...VALID_EXPERIENCE,
      start: "2022-05",
      end: "2021-12",
    }).end).toBe("End must be the same as or later than Start.");
    expect(validateExperienceForm({
      ...VALID_EXPERIENCE,
      start: "Senior engineer",
      end: "Current",
    }).end).toBeUndefined();
    expect(validateExperienceForm({
      ...VALID_EXPERIENCE,
      start: "2020-02-29",
      end: "2020-03-01",
    }).end).toBeUndefined();
    expect(validateExperienceForm({
      ...VALID_EXPERIENCE,
      start: "2020-02-30",
      end: "Present",
    }).start).toBe("Enter a valid year or date, or use a free-form period.");
  });

  it("caps highlight and tag counts and lengths", () => {
    const many = Array.from({ length: 13 }, () => "h").join("\n");
    const long = "x".repeat(301);
    const manyTags = Array.from({ length: 21 }, (_, i) => `t${i}`).join(",");
    const longTag = "x".repeat(41);

    expect(
      validateExperienceForm({ ...VALID_EXPERIENCE, highlights: many })
        .highlights,
    ).toBe("Add at most 12 highlights.");
    expect(
      validateExperienceForm({ ...VALID_EXPERIENCE, highlights: long })
        .highlights,
    ).toBe("Each highlight must be 300 characters or fewer.");
    expect(
      validateExperienceForm({ ...VALID_EXPERIENCE, tags: manyTags }).tags,
    ).toBe("Add at most 20 tags.");
    expect(
      validateExperienceForm({ ...VALID_EXPERIENCE, tags: longTag }).tags,
    ).toBe("Each tag must be 40 characters or fewer.");
  });
});

describe("buildExperienceEntry", () => {
  it("builds trimmed entries and drops blank optionals", () => {
    const entry = buildExperienceEntry(
      {
        role: " Engineer ",
        organization: " Org ",
        organizationUrl: "  ",
        location: " Remote ",
        start: " 2024 ",
        end: " Present ",
        summary: " Does things ",
        highlights: "a\n\nb\n",
        tags: "ts, react, , ts",
      },
      "exp-1",
    );
    expect(entry).toEqual({
      id: "exp-1",
      role: "Engineer",
      organization: "Org",
      location: "Remote",
      start: "2024",
      end: "Present",
      summary: "Does things",
      highlights: ["a", "b"],
      tags: ["ts", "react"],
    });
  });
});

describe("validateSiteContent", () => {
  it("aggregates prefixed errors and flags duplicate ids", () => {
    const errors = validateSiteContent({
      name: "",
      role: "R",
      location: "",
      intro: "I",
      socials: [],
      images: [],
      files: [],
      experience: [
        { id: "dup", role: "", organization: "O", start: "1", end: "2" },
        { id: "dup", role: "A", organization: "O", start: "1", end: "2" },
      ],
    });
    expect(errors["bio-name"]).toBe("Name is required.");
    expect(errors["entry-0-role"]).toBe("Role is required.");
    expect(errors["entry-1-id"]).toBe("Experience ids must be unique.");
  });

  it("passes for valid content", () => {
    const errors = validateSiteContent({
      name: "Suresh",
      role: "Engineer",
      location: "Nepal",
      intro: "An experienced engineer who builds useful software.",
      email: "hi@example.com",
      socials: [{ label: "GitHub", href: "https://github.com/x" }],
      images: [{ key: "images/a.webp", alt: "A work photo" }],
      files: [{ type: "work-photo", originalKey: "images/a.webp", alt: "A work photo" }],
      experience: [
        {
          id: "e1",
          role: "Engineer",
          organization: "Org",
          start: "2020",
          end: "2024",
          tags: ["ts"],
        },
      ],
    });
    expect(errors).toEqual({});
  });
});

describe("validateMediaFiles", () => {
  it("checks metadata for each type and detects duplicates", () => {
    const errors = validateMediaFiles([
      { type: "document", originalKey: "files/cv.pdf", title: "CV", contentType: "application/pdf" },
      { type: "work-photo", originalKey: "files/cv.pdf", alt: "", contentType: "application/pdf" },
      { type: "passport-photo", originalKey: "", alt: "Passport photo" },
    ]);
    expect(errors["file-0-title"]).toBeUndefined();
    expect(errors["file-1-originalKey"]).toBeDefined();
    expect(errors["file-1-alt"]).toBeDefined();
    expect(errors["file-1-contentType"]).toBeDefined();
    expect(errors["file-2-originalKey"]).toBeDefined();
  });
});
