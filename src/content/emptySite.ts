import type { SiteContent } from "../types/site";

/** Empty editor shape for a new installation; it contains no sample records. */
export const emptySite: SiteContent = {
  name: "",
  role: "",
  location: "",
  intro: "",
  socials: [],
  images: [],
  files: [],
  experience: [],
};
