import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function findChromium(): string | undefined {
  const cacheDir = path.join(os.homedir(), "Library", "Caches", "ms-playwright");
  if (!fs.existsSync(cacheDir)) return undefined;
  for (const entry of fs.readdirSync(cacheDir).sort().reverse()) {
    const p = path.join(
      cacheDir,
      entry,
      "chrome-headless-shell-mac-arm64",
      "chrome-headless-shell"
    );
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: findChromium()
  });

  const outDir = path.join(rootDir, "workspace", "screenshots");
  fs.mkdirSync(outDir, { recursive: true });

  const consoleErrors: string[] = [];

  try {
    // 1. Capture Live Swarm Studio UI with Inspector & Concurrency Proof open
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 920 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`console: ${m.text()}`);
    });

    await page.goto("http://127.0.0.1:4177/", { waitUntil: "networkidle" });
    await page.waitForTimeout(900);

    // Click first agent chip to show Inspector Drawer, and expand Concurrency Proof dock
    const firstChip = page.locator(".agent-chip").first();
    if (await firstChip.count()) {
      await firstChip.click();
    }
    const proofBtn = page.locator("button", { hasText: "Concurrency & Checks" });
    if (await proofBtn.count()) {
      await proofBtn.click();
    }
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, "studio-ui.png") });
    await ctx.close();

    // 2. Capture Standalone Built Site (/site)
    const siteCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const sitePage = await siteCtx.newPage();
    await sitePage.goto("http://127.0.0.1:4177/site", { waitUntil: "networkidle" });
    await sitePage.waitForTimeout(500);
    await sitePage.screenshot({
      path: path.join(outDir, "built-site-full.png"),
      fullPage: true
    });
    await siteCtx.close();

    console.log(
      JSON.stringify({
        studioScreenshot: path.join(outDir, "studio-ui.png"),
        builtSiteScreenshot: path.join(outDir, "built-site-full.png"),
        consoleErrors
      })
    );
    if (consoleErrors.length > 0) {
      process.exit(1);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
