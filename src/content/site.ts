import type { SiteContent } from "../types/site";

/**
 * PROTOTYPE CONTENT — replace this object with Suresh's real details.
 *
 * To serve images / CV from Backblaze B2:
 *   1. Upload files to a public bucket, e.g. "images/portrait.webp", "cv/suresh-cv.pdf".
 *   2. Set VITE_MEDIA_BASE_URL in .env.local to the bucket or CDN base URL.
 *   3. Replace the local "/placeholders/..." paths below with relative B2 keys.
 */
export const site: SiteContent = {
  name: "Suresh",
  role: "Software Engineer",
  location: "Nepal",
  intro:
    "I enjoy building simple, reliable software and turning practical ideas into products people can actually use. This prototype copy is placeholder text — edit src/content/site.ts to make it yours.",
  email: "hello@example.com",
  resumeKey: "/placeholders/resume-placeholder.pdf",
  socials: [
    { label: "GitHub", href: "https://github.com/" },
    { label: "LinkedIn", href: "https://www.linkedin.com/" },
  ],
  images: [
    { key: "/placeholders/portrait-1.svg", alt: "Placeholder portrait artwork 1" },
    { key: "/placeholders/portrait-2.svg", alt: "Placeholder portrait artwork 2" },
    { key: "/placeholders/portrait-3.svg", alt: "Placeholder portrait artwork 3" },
  ],
  experience: [
    {
      id: "placeholder-1",
      role: "Software Engineer",
      organization: "Company Name",
      organizationUrl: "https://example.com",
      location: "Remote",
      start: "2024",
      end: "Present",
      summary:
        "Placeholder summary — describe what you build, the problems you solve, and how you collaborate with the team.",
      highlights: [
        "Shipped a key feature that improved a measurable outcome.",
        "Worked across design, backend, and frontend to deliver reliable releases.",
      ],
      tags: ["TypeScript", "React", "Node.js"],
    },
    {
      id: "placeholder-2",
      role: "Junior Developer",
      organization: "Studio Name",
      location: "Kathmandu, Nepal",
      start: "2022",
      end: "2024",
      summary:
        "Placeholder summary — mention the products you contributed to and the scope of your ownership.",
      highlights: [
        "Built and maintained internal tools used by the whole team.",
      ],
      tags: ["JavaScript", "PostgreSQL"],
    },
    {
      id: "placeholder-3",
      role: "Software Intern",
      organization: "Company Name",
      location: "On-site",
      start: "2021",
      end: "2022",
      summary:
        "Placeholder summary — a short line about what you learned and delivered during the internship.",
      tags: ["Python", "Git"],
    },
  ],
  footerNote: "Simple, useful software.",
};
