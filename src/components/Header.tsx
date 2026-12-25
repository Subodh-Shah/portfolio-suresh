import { clsx } from "clsx";

import { useActiveSection } from "../hooks/useActiveSection";
import { ThemeToggle } from "./ThemeToggle";

const SECTION_LINKS = [
  { id: "profile", label: "Profile" },
  { id: "documents", label: "Documents" },
  { id: "photos", label: "Photos" },
  { id: "experience", label: "Experience" },
] as const;

interface HeaderProps {
  name: string;
  showRecords: boolean;
  showPhotos: boolean;
}

export function Header({ name, showRecords, showPhotos }: HeaderProps) {
  const sectionLinks = SECTION_LINKS.filter((link) => {
    if (link.id === "documents") return showRecords;
    if (link.id === "photos") return showPhotos;
    return true;
  });
  const activeId = useActiveSection(sectionLinks.map((link) => link.id));
  const firstName = name.trim().split(/\s+/)[0] || "Portfolio";

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-3">
        <a
          href="#profile"
          className="min-w-0 truncate rounded-md font-serif text-lg font-bold tracking-tight text-foreground transition-opacity duration-200 hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {firstName}
        </a>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <nav aria-label="Portfolio sections">
            <ul role="list" className="flex items-center gap-0.5 sm:gap-1">
              {sectionLinks.map((link) => {
                const active = activeId === link.id;
                return (
                  <li key={link.id}>
                    <a
                      href={`#${link.id}`}
                      aria-current={active ? "location" : undefined}
                      className={clsx(
                        "inline-flex min-h-11 items-center rounded-full px-2.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:px-3",
                        active
                          ? "font-medium text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {link.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
