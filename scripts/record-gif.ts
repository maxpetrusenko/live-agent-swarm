import { execFileSync } from "node:child_process";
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

async function getSnapshot() {
  const res = await fetch("http://127.0.0.1:4177/api/snapshot");
  return res.json();
}

async function smoothScrollTo(page: any, targetY: number, durationMs: number) {
  await page.evaluate((y: number) => {
    window.scrollTo({ top: y, behavior: "smooth" });
  }, targetY);
  await page.waitForTimeout(Math.min(durationMs, 900));
}

async function waitForStatus(
  target: "completed" | "running",
  timeoutMs = 120_000,
  onTick?: (snap: any, elapsedMs: number) => Promise<void>
) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const snap = await getSnapshot();
    if (onTick) await onTick(snap, Date.now() - start);
    if (snap.metrics.status === target) return snap;
    if (target === "completed" && snap.metrics.status === "failed") {
      throw new Error(
        `Swarm run failed (${snap.metrics.checksPassed}/${snap.metrics.checksTotal} checks passed)`
      );
    }
    await new Promise((r) => setTimeout(r, 450));
  }
  throw new Error(`Timed out waiting for status=${target}`);
}

async function main() {
  const videoTmpDir = path.join(rootDir, "workspace", "video-tmp");
  const docsAssetsDir = path.join(rootDir, "docs", "assets");
  const screenshotsDir = path.join(rootDir, "workspace", "screenshots");
  fs.rmSync(videoTmpDir, { recursive: true, force: true });
  fs.mkdirSync(videoTmpDir, { recursive: true });
  fs.mkdirSync(docsAssetsDir, { recursive: true });
  fs.mkdirSync(screenshotsDir, { recursive: true });

  const browser = await chromium.launch({
    headless: true,
    executablePath: findChromium()
  });

  const consoleErrors: string[] = [];
  let recordedVideoPath = "";

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      recordVideo: {
        dir: videoTmpDir,
        size: { width: 1280, height: 800 }
      }
    });

    const page = await context.newPage();
    page.on("pageerror", (e) => consoleErrors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") consoleErrors.push(`console: ${m.text()}`);
    });

    await page.goto("http://127.0.0.1:4177/", { waitUntil: "networkidle" });
    await page.waitForTimeout(600);

    // Click Launch Swarm in the real UI so the viewer sees the live run start
    const launchBtn = page.locator("button", { hasText: "Launch Swarm" });
    await launchBtn.click();

    let scrollStage = 0;
    const afterInitial = await waitForStatus("completed", 150_000, async (snap, elapsed) => {
      const verifiedCount = snap.sections.filter((s: any) => s.status === "verified").length;
      if (scrollStage === 0 && elapsed > 3800) {
        scrollStage = 1;
        await smoothScrollTo(page, 380, 1400);
      } else if (scrollStage === 1 && (elapsed > 7800 || verifiedCount >= 3)) {
        scrollStage = 2;
        await smoothScrollTo(page, 940, 1600);
      } else if (scrollStage === 2 && (elapsed > 11500 || verifiedCount >= 5)) {
        scrollStage = 3;
        await smoothScrollTo(page, 1380, 1400);
      }
    });

    const initialReport = {
      runId: afterInitial.metrics.runId,
      durationMs: afterInitial.metrics.elapsedMs,
      peakConcurrency: afterInitial.metrics.peakConcurrency,
      checksPassed: afterInitial.metrics.checksPassed,
      checksTotal: afterInitial.metrics.checksTotal,
      costUsd: afterInitial.metrics.totalCostUsd
    };
    console.log("Initial build complete:", JSON.stringify(initialReport));

    // Scroll to Pricing section, then inject a real disk fault so viewer sees red failure -> fixer cursor -> green recovery
    const pricingY = await page.evaluate(() => {
      const el = document.querySelector('[data-swarm-section="pricing"]');
      if (!el) return 1100;
      return Math.max(0, el.getBoundingClientRect().top + window.scrollY - 130);
    });
    await smoothScrollTo(page, pricingY, 900);
    await page.waitForTimeout(500);

    const faultBtn = page.locator("button", { hasText: "Inject Fault" });
    await faultBtn.click();
    await page.waitForTimeout(900);

    // Wait for real fault detection + fixer patch + Playwright re-verification
    const afterRecovery = await waitForStatus("completed", 90_000);
    await page.waitForTimeout(900);

    // Pan smoothly back to the top hero so the viewer sees the finished Swiss architectural site
    await smoothScrollTo(page, 0, 1400);
    await page.waitForTimeout(1400);

    const video = page.video();
    await context.close();
    if (video) {
      recordedVideoPath = await video.path();
    }

    // Capture crisp full-page screenshot of built site + studio UI + layout audit
    const siteCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const sitePage = await siteCtx.newPage();
    await sitePage.goto("http://127.0.0.1:4177/site", { waitUntil: "networkidle" });
    await sitePage.waitForTimeout(500);

    const layoutAudit = await sitePage.evaluate(() => {
      const h1 = document.querySelector("h1");
      const h1Style = h1 ? getComputedStyle(h1) : null;
      const bodyStyle = getComputedStyle(document.body);
      const bands = document.querySelectorAll(".sw-band").length;
      const overflowPx = Math.max(
        0,
        document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      return {
        scrollHeight: document.body.scrollHeight,
        overflowPx,
        swBands: bands,
        h1Text: h1?.textContent?.trim() ?? "",
        h1Font: h1Style?.fontFamily ?? "",
        h1Size: h1Style?.fontSize ?? "",
        bodyBg: bodyStyle.backgroundColor,
        sectionCount: document.querySelectorAll("[data-swarm-section]").length
      };
    });

    const builtSitePath = path.join(docsAssetsDir, "built-site-full.png");
    await sitePage.screenshot({ path: builtSitePath, fullPage: true });
    fs.copyFileSync(builtSitePath, path.join(screenshotsDir, "built-site-full.png"));
    await siteCtx.close();

    // Capture crisp Studio UI screenshot with inspector + concurrency drawer open
    const studioCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const studioPage = await studioCtx.newPage();
    await studioPage.goto("http://127.0.0.1:4177/", { waitUntil: "networkidle" });
    await studioPage.waitForTimeout(600);
    const firstChip = studioPage.locator(".agent-chip").first();
    if (await firstChip.count()) await firstChip.click();
    const proofBtn = studioPage.locator("button", { hasText: "Concurrency & Checks" });
    if (await proofBtn.count()) await proofBtn.click();
    await studioPage.waitForTimeout(350);
    const studioPngPath = path.join(docsAssetsDir, "studio-ui.png");
    await studioPage.screenshot({ path: studioPngPath });
    fs.copyFileSync(studioPngPath, path.join(screenshotsDir, "studio-ui.png"));
    await studioCtx.close();

    // Save benchmark report from this real recorded run
    const spans = afterRecovery.spans as Array<{
      agentId: string;
      startedAt: number;
      endedAt: number;
    }>;
    let overlappingPairs = 0;
    for (let i = 0; i < spans.length; i++) {
      for (let j = i + 1; j < spans.length; j++) {
        if (spans[i].agentId === spans[j].agentId) continue;
        if (spans[i].startedAt < spans[j].endedAt && spans[j].startedAt < spans[i].endedAt) {
          overlappingPairs++;
        }
      }
    }

    const report = {
      runId: afterRecovery.metrics.runId,
      recordedAt: new Date().toISOString(),
      initialBuild: initialReport,
      finalMetrics: afterRecovery.metrics,
      overlappingCrossAgentPairs: overlappingPairs,
      layoutAudit,
      consoleErrors
    };
    fs.writeFileSync(
      path.join(rootDir, "benchmark-report.json"),
      JSON.stringify(report, null, 2)
    );

    if (!recordedVideoPath || !fs.existsSync(recordedVideoPath)) {
      throw new Error("Playwright did not produce a video file");
    }

    // Encode crisp MP4 (for X / LinkedIn) and crisp optimized GIF (for GitHub README)
    const mp4Path = path.join(docsAssetsDir, "swarm-demo.mp4");
    const gifPath = path.join(docsAssetsDir, "swarm-demo.gif");
    const palettePath = path.join(videoTmpDir, "palette.png");

    // 1. MP4 at 1.25x speed, crisp H.264 1280x800
    execFileSync(
      "/opt/homebrew/bin/ffmpeg",
      [
        "-y",
        "-i",
        recordedVideoPath,
        "-filter:v",
        "setpts=0.8*PTS,fps=30",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "20",
        "-movflags",
        "+faststart",
        mp4Path
      ],
      { stdio: "inherit" }
    );

    // 2. High-quality 2-pass palette GIF (1.4x speed, 960px wide, 12fps, crisp lanczos + bayer dither)
    execFileSync(
      "/opt/homebrew/bin/ffmpeg",
      [
        "-y",
        "-i",
        recordedVideoPath,
        "-vf",
        "setpts=0.72*PTS,fps=12,scale=960:-1:flags=lanczos,palettegen=max_colors=192:stats_mode=diff",
        palettePath
      ],
      { stdio: "inherit" }
    );

    execFileSync(
      "/opt/homebrew/bin/ffmpeg",
      [
        "-y",
        "-i",
        recordedVideoPath,
        "-i",
        palettePath,
        "-lavfi",
        "setpts=0.72*PTS,fps=12,scale=960:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle",
        gifPath
      ],
      { stdio: "inherit" }
    );

    const gifBytes = fs.statSync(gifPath).size;
    const mp4Bytes = fs.statSync(mp4Path).size;

    console.log(
      JSON.stringify(
        {
          ok: true,
          gifPath,
          gifMB: Number((gifBytes / (1024 * 1024)).toFixed(2)),
          mp4Path,
          mp4MB: Number((mp4Bytes / (1024 * 1024)).toFixed(2)),
          layoutAudit,
          overlappingPairs,
          checksPassed: afterRecovery.metrics.checksPassed,
          checksTotal: afterRecovery.metrics.checksTotal,
          consoleErrors
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
