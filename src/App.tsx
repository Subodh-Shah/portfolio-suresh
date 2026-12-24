import { useEffect } from "react";

import { site } from "./content/site";
import { ExperienceSection } from "./components/ExperienceSection";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";

function useDocumentMeta(): void {
  useEffect(() => {
    const name = site.name.trim();
    const role = site.role.trim();
    document.title =
      [name, role].filter(Boolean).join(" — ") || "Portfolio";

    const description = site.intro.trim();
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (meta !== null && description !== "") {
      meta.content = description;
    }
  }, []);
}

export default function App() {
  useDocumentMeta();

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-accent-foreground"
      >
        Skip to content
      </a>

      <Header name={site.name} />

      <main id="main-content" tabIndex={-1} className="flex-1">
        <Hero site={site} />
        <ExperienceSection entries={site.experience} />
      </main>

      <Footer site={site} />
    </div>
  );
}
