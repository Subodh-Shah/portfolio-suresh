import { describe, expect, it } from "vitest";
import { emptySite } from "../../content/emptySite";
import { publicDocuments, publicPhotos } from "../publicMedia";

describe("public media selection", () => {
  const site = {
    ...emptySite,
    profilePhotoKey: "/portrait.jpg",
    profilePhotoDisplayKey: "/portrait-display.webp",
    resumeKey: "/cv.pdf",
    files: [
      { type: "work-photo" as const, originalKey: "/work.jpg", thumbnailKey: "/work-thumb.webp", displayKey: "/work-display.webp", alt: "Work photo" },
      { type: "passport-photo" as const, originalKey: "/passport.jpg", alt: "Passport" },
      { type: "document" as const, originalKey: "/award.pdf", title: "Award" },
    ],
  };

  it("selects derivatives for display and originals for downloads", () => {
    const photos = publicPhotos(site);
    expect(photos.map(photo => photo.category)).toEqual(["work", "passport", "portrait"]);
    expect(photos[0]).toMatchObject({ thumbnailUrl: "/work-thumb.webp", previewUrl: "/work-display.webp", downloadUrl: "/work.jpg" });
    expect(photos[1]).toMatchObject({ thumbnailUrl: "/passport.jpg", previewUrl: "/passport.jpg" });
    expect(photos[2]).toMatchObject({ previewUrl: "/portrait-display.webp", downloadUrl: "/portrait.jpg" });
  });

  it("includes typed documents alongside the CV", () => {
    expect(publicDocuments(site).map(doc => [doc.title, doc.downloadUrl])).toEqual([["CV", "/cv.pdf"], ["Award", "/award.pdf"]]);
  });
});
