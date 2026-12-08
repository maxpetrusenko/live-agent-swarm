import { useEffect, useRef } from "react";
import type { SectionArtifact } from "../types";

interface LiveSectionItemProps {
  section: SectionArtifact;
}

function LiveSectionItem({ section }: LiveSectionItemProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const lastExecutedVersionRef = useRef<number>(0);

  // Execute section's scoped JS inside its live DOM root when a new built version lands
  useEffect(() => {
    if (!hostRef.current) return;
    if (section.version === 0 || !section.js.trim()) return;
    if (lastExecutedVersionRef.current === section.version) return;
    lastExecutedVersionRef.current = section.version;

    try {
      const root = hostRef.current;
      const fn = new Function("root", section.js);
      fn(root);
    } catch {
      // Errors are captured and surfaced deterministically by Playwright verification
    }
  }, [section.version, section.js, section.html]);

  const activeHtml = section.html.trim()
    ? section.html
    : section.streamPreview.trim();

  const statusText =
    section.status === "verified"
      ? `VERIFIED v${section.version} (${section.verifiedChecks.filter((c) => c.passed).length}/${section.verifiedChecks.length})`
      : section.status === "failed"
        ? `FAULT DETECTED v${section.version}`
        : section.status === "building"
          ? `STREAMING LIVE...`
          : section.status === "verifying"
            ? `PLAYWRIGHT VERIFYING v${section.version}`
            : section.status === "built"
              ? `BUILT v${section.version}`
              : `QUEUED`;

  return (
    <section
      id={section.sectionId}
      data-swarm-section={section.sectionId}
      data-version={section.version}
      className="live-section-slot"
      ref={hostRef}
    >
      {section.css.trim() && <style>{section.css}</style>}

      <div className={`section-meta-tag ${section.status}`}>
        <span>#{section.sectionId}</span>
        <span>{statusText}</span>
      </div>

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
          <div className="section-placeholder-title">{section.title}</div>
          <div className="section-placeholder-meta">
            slot: {section.sectionId} | target: 1200 x {section.expectedHeight}px |{" "}
            {section.lockedBy ? `locked by ${section.lockedBy}` : "awaiting builder agent"}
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
    <div className="site-canvas" ref={canvasRef}>
      {sections.map((section) => (
        <LiveSectionItem key={section.sectionId} section={section} />
      ))}
    </div>
  );
}
