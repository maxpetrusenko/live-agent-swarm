import fs from "node:fs/promises";
import path from "node:path";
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
    await fs.rm(this.rootDir, { recursive: true, force: true });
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

    const combinedJs = ordered
      .filter((s) => s.js.trim().length > 0)
      .map(
        (s) => `// === section: ${s.sectionId} (v${s.version}) ===
(function(){
  try {
    const root = document.querySelector('[data-swarm-section="${s.sectionId}"]');
    ${s.js}
  } catch (err) {
    window.__SWARM_ERRORS__.push({ section: "${s.sectionId}", message: String(err) });
    console.error("[swarm:${s.sectionId}]", err);
  }
})();`
      )
      .join("\n\n");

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
    :root {
      --paper: #F8F9FA;
      --surface: #FFFFFF;
      --ink: #111318;
      --muted: #525B68;
      --line: #E2E6EC;
      --accent: #0D99FF;
      --accent-dark: #0077CC;
      --teal: #0F766E;
      --coral: #E5484D;
    }
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--paper);
      color: var(--ink);
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
      overflow-x: hidden;
    }
    h1, h2, h3, h4 {
      font-family: "Space Grotesk", sans-serif;
      letter-spacing: -0.025em;
      margin: 0;
    }
    code, pre, .mono {
      font-family: "JetBrains Mono", monospace;
    }
    .site-shell {
      width: 1200px;
      max-width: 100%;
      margin: 0 auto;
      background: var(--paper);
    }
    section[data-swarm-section] {
      position: relative;
      width: 100%;
      border-bottom: 1px solid var(--line);
    }
    .swarm-placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      color: #8A94A6;
      font-family: "JetBrains Mono", monospace;
      font-size: 13px;
      background: repeating-linear-gradient(
        -45deg,
        #F8F9FA,
        #F8F9FA 12px,
        #F2F4F7 12px,
        #F2F4F7 24px
      );
    }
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
  <main class="site-shell" data-prompt="${prompt.replace(/"/g, "&quot;")}">
    ${combinedHtml}
  </main>
  <script>
    ${combinedJs}
  </script>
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
