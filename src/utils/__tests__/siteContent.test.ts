import { describe, expect, it } from "vitest";

import {
  MAX_EXPERIENCE_ENTRIES,
  MAX_SOCIAL_LINKS,
  normalizeSiteContent,
  serializeSiteContent,
} from "../siteContent";

describe("normalizeSiteContent", () => {
  it("returns null for non-object input", () => {
    expect(normalizeSiteContent(null)).toBeNull();
    expect(normalizeSiteContent("nope")).toBeNull();
    expect(normalizeSiteContent(42)).toBeNull();
    expect(normalizeSiteContent([])).toBeNull();
    expect(normalizeSiteContent(undefined)).toBeNull();
  });

  it("trims text and drops blank optional fields", () => {
    const site = normalizeSiteContent({
      name: "  Suresh  ",
      role: " Engineer ",
      location: "  ",
      intro: "Hello",
      email: "  ",
      footerNote: "  note  ",
    });
    expect(site).toEqual({
      name: "Suresh",
      role: "Engineer",
      location: "",
      intro: "Hello",
      socials: [],
      images: [],
      files: [],
      experience: [],
      footerNote: "note",
    });
  });

  it("normalizes carriage-return line endings in persisted text", () => {
    const site = normalizeSiteContent({
      name: "Suresh",
      role: "Engineer",
      location: "Nepal",
      intro: "First\r\nSecond\rThird",
    });
    expect(site?.intro).toBe("First\nSecond\nThird");
  });

  it("drops malformed socials and images and caps list sizes", () => {
    const many = Array.from({ length: MAX_SOCIAL_LINKS + 2 }, (_, index) => ({
      label: `Link ${index}`,
      href: `https://example.com/${index}`,
    }));
    const site = normalizeSiteContent({
      name: "n",
      role: "r",
      location: "",
      intro: "i",
      socials: [
        { label: "GitHub", href: "https://github.com/x" },
        { label: "" },
        { href: "https://x.com" },
        "junk",
        null,
        ...many,
      ],
      images: [
        { key: "images/a.webp", alt: "A" },
        { alt: "no key" },
        { key: "  ", alt: "blank key" },
        7,
        { key: "images/b.webp" },
      ],
    });

    expect(site?.socials).toHaveLength(MAX_SOCIAL_LINKS);
    expect(site?.socials[0]).toEqual({
      label: "GitHub",
      href: "https://github.com/x",
    });
    expect(site?.images).toEqual([
      { key: "images/a.webp", alt: "A" },
      { key: "images/b.webp", alt: "" },
    ]);
  });

  it("requires role and organization for experience and generates unique ids", () => {
    const site = normalizeSiteContent({
      name: "n",
      role: "r",
      location: "",
      intro: "i",
      experience: [
        { id: "one", role: "A", organization: "Org", start: "2020", end: "2021" },
        { role: "B", organization: "Org2", start: "2021", end: "2022" },
        { id: "one", role: "C", organization: "Org3", start: "2022", end: "2023" },
        { id: "", role: "D", organization: "Org4", start: "2023", end: "2024" },
        { role: "", organization: "Nope" },
        { role: "No org" },
      ],
    });
    expect(site?.experience.map((entry) => entry.id)).toEqual([
      "one",
      "experience-2",
      "one-2",
      "experience-4",
    ]);
  });

  it("keeps non-blank optional experience fields and drops blank ones", () => {
    const site = normalizeSiteContent({
      name: "n",
      role: "r",
      location: "",
      intro: "i",
      experience: [
        {
          id: "e1",
          role: "A",
          organization: "Org",
          start: "2020",
          end: "2021",
          organizationUrl: " https://org.example.com ",
          location: "Remote",
          summary: "  ",
          highlights: ["Shipped it", "  ", ""],
          tags: ["ts", " ts ", ""],
        },
      ],
    });
    expect(site?.experience[0]).toEqual({
      id: "e1",
      role: "A",
      organization: "Org",
      start: "2020",
      end: "2021",
      organizationUrl: "https://org.example.com",
      location: "Remote",
      highlights: ["Shipped it"],
      tags: ["ts"],
    });
  });

  it("caps experience entries at the limit", () => {
    const experience = Array.from(
      { length: MAX_EXPERIENCE_ENTRIES + 5 },
      (_, index) => ({
        id: `e${index}`,
        role: `Role ${index}`,
        organization: "Org",
        start: "2020",
        end: "2021",
      }),
    );
    const site = normalizeSiteContent({
      name: "n",
      role: "r",
      location: "",
      intro: "i",
      experience,
    });
    expect(site?.experience).toHaveLength(MAX_EXPERIENCE_ENTRIES);
  });
});

describe("serializeSiteContent", () => {
  const base = {
    name: "Suresh",
    role: "Engineer",
    location: "Nepal",
    intro: "Hello",
  };

  it("migrates legacy references once and preserves typed derivatives on round-trip", () => {
    const legacy = normalizeSiteContent({
      ...base,
      images: [{ key: "/photos/a.jpg", alt: "Work photo" }, { key: "/photos/a.jpg", alt: "Duplicate" }],
      passportPhotoKey: "https://example.com/passport.png",
      profilePhotoKey: "/portrait.jpg",
    });
    if (!legacy) throw new Error("Expected a site");
    expect(legacy.files).toEqual([
      { type: "work-photo", originalKey: "/photos/a.jpg", alt: "Work photo" },
      { type: "passport-photo", originalKey: "https://example.com/passport.png", alt: "Passport-size photo" },
    ]);
    legacy.files[0].displayKey = "files/display.webp";
    legacy.files[0].thumbnailKey = "files/thumb.webp";
    const payload = serializeSiteContent(legacy);
    expect(payload).not.toHaveProperty("images");
    expect(payload).not.toHaveProperty("passportPhotoKey");
    expect(normalizeSiteContent(payload)).toEqual(legacy);
    expect(normalizeSiteContent({ ...payload, images: [{ key: "/old.jpg", alt: "Old" }] })?.files).toEqual(legacy.files);
  });

  it("produces a plain payload with schemaVersion and omits blank optionals", () => {
    const payload = serializeSiteContent({
      ...base,
      socials: [],
      images: [],
      files: [],
      experience: [],
    });
    expect(payload).toEqual({
      schemaVersion: 2,
      name: "Suresh",
      role: "Engineer",
      location: "Nepal",
      intro: "Hello",
      socials: [],
      files: [],
      experience: [],
    });
  });

  it("keeps present optionals and nested experience fields", () => {
    const payload = serializeSiteContent({
      ...base,
      email: "hi@example.com",
      profilePhotoKey: "https://storage.example/profile/photo.webp",
      passportPhotoKey: "https://storage.example/passport/photo.webp",
      resumeKey: "cv/suresh.pdf",
      footerNote: "Note",
      socials: [{ label: "GitHub", href: "https://github.com/x" }],
      images: [{ key: "images/a.webp", alt: "A" }],
      files: [
        { type: "work-photo", originalKey: "images/a.webp", alt: "A" },
        { type: "passport-photo", originalKey: "https://storage.example/passport/photo.webp", alt: "Passport-size photo" },
      ],
      experience: [
        {
          id: "e1",
          role: "A",
          organization: "Org",
          start: "2020",
          end: "2021",
          organizationUrl: "https://org.example.com",
          location: "Remote",
          summary: "Summary",
          highlights: ["H1"],
          tags: ["ts"],
        },
      ],
    });
    expect(payload).toMatchObject({
      email: "hi@example.com",
      files: [
        { type: "work-photo", originalKey: "images/a.webp", alt: "A" },
        { type: "passport-photo", originalKey: "https://storage.example/passport/photo.webp", alt: "Passport-size photo" },
      ],
      resumeKey: "cv/suresh.pdf",
      footerNote: "Note",
      experience: [
        {
          id: "e1",
          organizationUrl: "https://org.example.com",
          location: "Remote",
          summary: "Summary",
          highlights: ["H1"],
          tags: ["ts"],
        },
      ],
    });
  });

  it("round-trips through normalization unchanged", () => {
    const site = normalizeSiteContent({
      ...base,
      email: "hi@example.com",
      passportPhotoKey: "https://storage.example/passport/photo.webp",
      socials: [{ label: "GitHub", href: "https://github.com/x" }],
      images: [{ key: "images/a.webp", alt: "A" }],
      experience: [
        {
          id: "e1",
          role: "A",
          organization: "Org",
          start: "2020",
          end: "2021",
          highlights: ["H1", "H2"],
        },
      ],
    });
    expect(site).not.toBeNull();
    if (site === null) throw new Error("Expected normalized site content.");
    const payload = serializeSiteContent(site);
    expect(normalizeSiteContent(payload)).toEqual(site);
  });

  it("drops blank rows on save", () => {
    const payload = serializeSiteContent({
      ...base,
      socials: [
        { label: "GitHub", href: "https://github.com/x" },
        { label: "  ", href: " " },
      ],
      images: [{ key: "images/a.webp", alt: "A" }, { key: " ", alt: " " }],
      files: [{ type: "work-photo", originalKey: "images/a.webp", alt: "A" }],
      experience: [],
    });
    expect(payload.socials).toEqual([
      { label: "GitHub", href: "https://github.com/x" },
    ]);
    expect(payload.files).toEqual([{ type: "work-photo", originalKey: "images/a.webp", alt: "A" }]);
  });
});
