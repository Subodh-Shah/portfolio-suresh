import type { SiteContent } from "../types/site";
import starterContent from "./starter-site.json";

/**
 * PLACEHOLDER STARTER CONTENT.
 *
 * Users edit live content at /admin (stored in Firestore at site/public).
 * This local copy is:
 *  - the seed for the Firebase emulator (`npm run seed:emulator`),
 *  - the starting draft shown in the admin when no document exists yet,
 *  - the copy the admin's "Reset changes" action reverts to while editing.
 *
 * Replace it with real details (or set real content in /admin and update this
 * file once) so new admin sessions start from the right copy.
 *
 * To serve images / CV from Backblaze B2, replace the local "/placeholders/..."
 * paths with relative keys such as "images/portrait-1.webp" / "cv/suresh-cv.pdf"
 * and set VITE_MEDIA_BASE_URL.
 */
export const starterSite: SiteContent = starterContent;
