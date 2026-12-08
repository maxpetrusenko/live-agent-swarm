import { useEffect, useRef } from "react";
import { SWARM_DESIGN_SYSTEM_CSS } from "../../server/designSystem";
import type { SectionArtifact } from "../types";

interface LiveSectionItemProps {
  section: SectionArtifact;
}

function LiveSectionItem({ section }: LiveSectionItemProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const lastExecutedVersionRef = useRef<number>(0);

  useEffect(() => {
    if (!hostRef.current) return;
    if (section.version === 0 || !section.js.trim()) return;
    if (lastExecutedVersionRef.current === section.version) return;
    lastExecutedVersionRef.current = section.version;

    try {
      const root = hostRef.current;
      const fn = new Function("root", `{\n${section.js}\n}`);
      fn(root);
    } catch {
      // Captured deterministically by Playwright verification
    }
  }, [section.version, section.js, section.html]);

  const activeHtml = section.html.trim()
    ? section.html
    : section.streamPreview.trim();

  return (
    <section
      id={section.sectionId}
      data-swarm-section={section.sectionId}
      data-version={section.version}
      className="live-section-slot"
      ref={hostRef}
    >
      {section.css.trim() && <style>{section.css}</style>}

      {activeHtml ? (
        <div
          className="live-section-html"
          dangerouslySetInnerHTML={{
            __html:
              section.status === "building" && !section.html
                ? `${activeHtml}<span class="stream-caret"></span>`
                : activeHtml
          }}
        />
      ) : (
        <div
          className="section-placeholder"
          style={{ minHeight: `${section.expectedHeight}px` }}
        >
          <div className="section-placeholder-meta">
            {section.title} ({section.expectedHeight}px)
          </div>
        </div>
      )}
    </section>
  );
}

interface LiveSiteCanvasProps {
  sections: SectionArtifact[];
  canvasRef: React.RefObject<HTMLDivElement | null>;
}

export function LiveSiteCanvas({ sections, canvasRef }: LiveSiteCanvasProps) {
  return (
    <div className="site-canvas sw-site-root" ref={canvasRef}>
      <style>{SWARM_DESIGN_SYSTEM_CSS}</style>
      {sections.map((section) => (
        <LiveSectionItem key={section.sectionId} section={section} />
      ))}
    </div>
  );
}
