import fs from "node:fs/promises";
import path from "node:path";
import { SWARM_DESIGN_SYSTEM_CSS } from "./designSystem.js";
import type { SectionArtifact } from "./types.js";

export class SiteBuilder {
  readonly rootDir: string;
  readonly componentsDir: string;
  readonly distDir: string;
  readonly screenshotsDir: string;

  constructor(baseDir: string) {
    this.rootDir = path.join(baseDir, "workspace");
    this.componentsDir = path.join(this.rootDir, "components");
    this.distDir = path.join(this.rootDir, "dist");
    this.screenshotsDir = path.join(this.rootDir, "screenshots");
  }

  async init(): Promise<void> {
    await fs.rm(this.componentsDir, { recursive: true, force: true });
    await fs.rm(this.distDir, { recursive: true, force: true });
    await fs.mkdir(this.componentsDir, { recursive: true });
    await fs.mkdir(this.distDir, { recursive: true });
    await fs.mkdir(this.screenshotsDir, { recursive: true });
  }

  async writeComponent(section: SectionArtifact): Promise<string> {
    const htmlPath = path.join(this.componentsDir, `${section.sectionId}.html`);
    const cssPath = path.join(this.componentsDir, `${section.sectionId}.css`);
    const jsPath = path.join(this.componentsDir, `${section.sectionId}.js`);

    await Promise.all([
      fs.writeFile(htmlPath, section.html, "utf8"),
      fs.writeFile(cssPath, section.css, "utf8"),
      fs.writeFile(jsPath, section.js, "utf8")
    ]);

    return htmlPath;
  }

  async assembleSite(sections: SectionArtifact[], prompt: string): Promise<string> {
    const ordered = [...sections].sort((a, b) => a.order - b.order);

    const combinedCss = ordered
      .filter((s) => s.css.trim().length > 0)
      .map((s) => `/* === section: ${s.sectionId} (v${s.version}) === */\n${s.css}`)
      .join("\n\n");

    const combinedHtml = ordered
      .map((s) => {
        const inner = s.html.trim()
          ? s.html
          : `<div class="swarm-placeholder" style="min-height:${s.expectedHeight}px">Waiting for ${s.title}...</div>`;
        return `<section id="${s.sectionId}" data-swarm-section="${s.sectionId}" data-version="${s.version}">\n${inner}\n</section>`;
      })
      .join("\n");

    const sectionScripts = ordered
      .filter((s) => s.js.trim().length > 0)
      .map(
        (s) => `  <script data-swarm-script="${s.sectionId}">
// === section: ${s.sectionId} (v${s.version}) ===
(function(root){
  try {
    {
      ${s.js}
    }
  } catch (err) {
    window.__SWARM_ERRORS__.push({ section: "${s.sectionId}", message: String(err) });
    console.error("[swarm:${s.sectionId}]", err);
  }
})(document.querySelector('[data-swarm-section="${s.sectionId}"]'));
  </script>`
      )
      .join("\n");

    const fullHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Swarm Built Site</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    html, body {
      margin: 0;
      padding: 0;
      background: #F8F9FA;
      color: #121417;
      overflow-x: hidden;
    }
    section[data-swarm-section] {
      position: relative;
      width: 100%;
    }
    .swarm-placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      color: #8A94A6;
      font-family: "JetBrains Mono", monospace;
      font-size: 13px;
      border-bottom: 1px solid #E4E7EC;
      background: #F8F9FA;
    }
    ${SWARM_DESIGN_SYSTEM_CSS}
    ${combinedCss}
  </style>
</head>
<body>
  <script>
    window.__SWARM_ERRORS__ = [];
    window.addEventListener("error", function(e) {
      window.__SWARM_ERRORS__.push({ section: "global", message: e.message || String(e) });
    });
  </script>
  <main class="sw-site-root" data-prompt="${prompt.replace(/"/g, "&quot;")}">
    ${combinedHtml}
  </main>
${sectionScripts}
</body>
</html>`;

    const outPath = path.join(this.distDir, "index.html");
    await fs.writeFile(outPath, fullHtml, "utf8");
    await fs.writeFile(
      path.join(this.rootDir, "manifest.json"),
      JSON.stringify(
        {
          prompt,
          builtAt: new Date().toISOString(),
          sections: ordered.map((s) => ({
            sectionId: s.sectionId,
            version: s.version,
            status: s.status,
            bytes: s.html.length + s.css.length + s.js.length
          }))
        },
        null,
        2
      ),
      "utf8"
    );

    return outPath;
  }

  getDistIndexPath(): string {
    return path.join(this.distDir, "index.html");
  }
}
