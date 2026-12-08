import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";
import type { SectionBlueprint } from "./blueprints.js";
import type { Rect, VerificationCheck } from "./types.js";

function findChromiumExecutable(): string | undefined {
  if (process.env.SWARM_CHROMIUM_PATH && fs.existsSync(process.env.SWARM_CHROMIUM_PATH)) {
    return process.env.SWARM_CHROMIUM_PATH;
  }

  const cacheDir = path.join(os.homedir(), "Library", "Caches", "ms-playwright");
  if (fs.existsSync(cacheDir)) {
    const entries = fs.readdirSync(cacheDir).sort().reverse();
    for (const entry of entries) {
      if (entry.startsWith("chromium_headless_shell-")) {
        const candidates = [
          path.join(cacheDir, entry, "chrome-headless-shell-mac-arm64", "chrome-headless-shell"),
          path.join(cacheDir, entry, "chrome-headless-shell-mac-x64", "chrome-headless-shell"),
          path.join(cacheDir, entry, "chrome-linux", "headless_shell")
        ];
        for (const c of candidates) {
          if (fs.existsSync(c)) return c;
        }
      }
      if (entry.startsWith("chromium-")) {
        const candidates = [
          path.join(
            cacheDir,
            entry,
            "chrome-mac-arm64",
            "Google Chrome for Testing.app",
            "Contents",
            "MacOS",
            "Google Chrome for Testing"
          ),
          path.join(
            cacheDir,
            entry,
            "chrome-mac",
            "Chromium.app",
            "Contents",
            "MacOS",
            "Chromium"
          )
        ];
        for (const c of candidates) {
          if (fs.existsSync(c)) return c;
        }
      }
    }
  }

  const systemMacChrome =
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (fs.existsSync(systemMacChrome)) {
    return systemMacChrome;
  }

  return undefined;
}

export interface BrowserActionCallbackPayload {
  agentId: string;
  sectionId: string;
  selector: string;
  action: "click" | "type" | "assert" | "layout" | "console";
  label: string;
  rect: Rect;
  passed?: boolean;
  detail?: string;
}

export class PlaywrightPool {
  private browser: Browser | null = null;
  private contexts = new Map<string, { context: BrowserContext; page: Page }>();
  private launchPromise: Promise<Browser> | null = null;

  async ensureBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) {
      return this.browser;
    }
    if (this.launchPromise) {
      return this.launchPromise;
    }

    const executablePath = findChromiumExecutable();
    this.launchPromise = chromium
      .launch({
        headless: true,
        executablePath,
        args: [
          "--no-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu"
        ]
      })
      .then((b) => {
        this.browser = b;
        this.launchPromise = null;
        return b;
      })
      .catch((err) => {
        this.launchPromise = null;
        throw err;
      });

    return this.launchPromise;
  }

  async getOrCreateContext(agentId: string): Promise<{
    contextId: string;
    context: BrowserContext;
    page: Page;
  }> {
    const existing = this.contexts.get(agentId);
    if (existing && !existing.page.isClosed()) {
      return { contextId: `ctx-${agentId}`, ...existing };
    }

    const browser = await this.ensureBrowser();
    const context = await browser.newContext({
      viewport: { width: 1200, height: 900 },
      deviceScaleFactor: 1
    });
    const page = await context.newPage();
    this.contexts.set(agentId, { context, page });
    return { contextId: `ctx-${agentId}`, context, page };
  }

  async verifySection(params: {
    agentId: string;
    siteUrl: string;
    blueprint: SectionBlueprint;
    screenshotsDir: string;
    onAction: (ev: BrowserActionCallbackPayload) => void;
    onCheck: (check: VerificationCheck) => void;
    waitIfPaused: () => Promise<void>;
  }): Promise<{
    passed: boolean;
    checks: VerificationCheck[];
    failures: string[];
    sectionRect: Rect | null;
    screenshotPath: string | null;
  }> {
    const { agentId, siteUrl, blueprint, screenshotsDir, onAction, onCheck, waitIfPaused } =
      params;
    const { page } = await this.getOrCreateContext(agentId);
    const checks: VerificationCheck[] = [];
    const failures: string[] = [];
    const consoleErrors: string[] = [];

    const onPageError = (err: Error) => {
      consoleErrors.push(err.message);
    };
    const onConsole = (msg: { type: () => string; text: () => string }) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    };

    page.on("pageerror", onPageError);
    page.on("console", onConsole);

    try {
      await waitIfPaused();
      await page.goto(`${siteUrl}?section=${blueprint.sectionId}&t=${Date.now()}`, {
        waitUntil: "domcontentloaded",
        timeout: 12000
      });

      const sectionSelector = `[data-swarm-section="${blueprint.sectionId}"]`;
      const sectionRect = await this.measureElement(page, sectionSelector);

      if (sectionRect) {
        onAction({
          agentId,
          sectionId: blueprint.sectionId,
          selector: sectionSelector,
          action: "layout",
          label: `Inspecting ${blueprint.sectionId}`,
          rect: sectionRect
        });
      }

      // 1. Deterministic Layout & Overflow Check
      await waitIfPaused();
      const tLayout = Date.now();
      const layoutInfo = await page.evaluate((secId) => {
        const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const sec = document.querySelector(`[data-swarm-section="${secId}"]`);
        const secRect = sec?.getBoundingClientRect();
        const secOverflow = sec ? sec.scrollWidth - sec.clientWidth : 0;
        const swarmErrors = Array.isArray((window as unknown as Record<string, unknown>).__SWARM_ERRORS__)
          ? ((window as unknown as Record<string, unknown>).__SWARM_ERRORS__ as Array<{ section: string; message: string }>)
          : [];
        return {
          docOverflow,
          secOverflow,
          height: secRect ? Math.round(secRect.height) : 0,
          width: secRect ? Math.round(secRect.width) : 0,
          swarmErrors: swarmErrors.filter(
            (e) => e.section === secId || e.section === "global"
          )
        };
      }, blueprint.sectionId);

      const layoutPassed =
        layoutInfo.width >= 300 &&
        layoutInfo.height >= 48 &&
        layoutInfo.docOverflow <= 4 &&
        layoutInfo.secOverflow <= 4;

      const layoutCheck: VerificationCheck = {
        id: `${blueprint.sectionId}-layout-${Date.now()}`,
        sectionId: blueprint.sectionId,
        name: "Layout geometry & zero overflow",
        selector: sectionSelector,
        action: "layout",
        passed: layoutPassed,
        detail: layoutPassed
          ? `${layoutInfo.width}x${layoutInfo.height}px, overflow ${Math.max(0, layoutInfo.docOverflow)}px`
          : `Overflow/geometry fail: ${layoutInfo.width}x${layoutInfo.height}px, docOverflow=${layoutInfo.docOverflow}px, secOverflow=${layoutInfo.secOverflow}px`,
        rect: sectionRect ?? undefined,
        latencyMs: Date.now() - tLayout,
        ts: Date.now(),
        agentId
      };
      checks.push(layoutCheck);
      onCheck(layoutCheck);
      if (!layoutPassed) failures.push(layoutCheck.detail);

      // 2. Execute each real interactive check inside this agent's isolated BrowserContext
      for (const spec of blueprint.verifySpec) {
        await waitIfPaused();
        const t0 = Date.now();
        const scopedSelector = `${sectionSelector} ${spec.selector}`;
        let passed = false;
        let detail = "";
        let rect: Rect | null = null;

        try {
          const loc = page.locator(scopedSelector).first();
          await loc.waitFor({ state: "attached", timeout: 3500 });
          rect = await this.measureElement(page, scopedSelector);

          if (rect) {
            onAction({
              agentId,
              sectionId: blueprint.sectionId,
              selector: spec.selector,
              action: spec.action,
              label: spec.name,
              rect
            });
          }

          let beforeVal = "";
          if (spec.assertSelector) {
            beforeVal = await this.readElementState(
              page,
              `${sectionSelector} ${spec.assertSelector}`
            );
          }

          if (spec.action === "click") {
            await loc.click({ timeout: 3500 });
          } else if (spec.action === "type") {
            const inputType = await loc.getAttribute("type");
            if (inputType === "range") {
              await loc.evaluate((el, val) => {
                const input = el as HTMLInputElement;
                input.value = val;
                input.dispatchEvent(new Event("input", { bubbles: true }));
                input.dispatchEvent(new Event("change", { bubbles: true }));
              }, spec.inputValue ?? "32");
            } else {
              await loc.fill(spec.inputValue ?? "test", { timeout: 3500 });
              await loc.dispatchEvent("input");
            }
          } else if (spec.action === "assert") {
            const visible = await loc.isVisible();
            if (!visible) throw new Error(`Element ${spec.selector} is not visible`);
          }

          await page.waitForTimeout(60);

          if (spec.assertSelector) {
            let afterVal = await this.readElementState(
              page,
              `${sectionSelector} ${spec.assertSelector}`
            );
            if (spec.expectChange && afterVal === beforeVal) {
              for (let attempt = 0; attempt < 4 && afterVal === beforeVal; attempt++) {
                await page.waitForTimeout(60);
                afterVal = await this.readElementState(
                  page,
                  `${sectionSelector} ${spec.assertSelector}`
                );
              }
            }
            if (spec.expectChange && afterVal === beforeVal) {
              throw new Error(
                `Expected ${spec.assertSelector} state to change after ${spec.action} on ${spec.selector}, stayed "${beforeVal.slice(0, 60)}"`
              );
            }
            if (spec.expectContains && !afterVal.toLowerCase().includes(spec.expectContains.toLowerCase())) {
              throw new Error(
                `Expected ${spec.assertSelector} to contain "${spec.expectContains}", got "${afterVal.slice(0, 60)}"`
              );
            }
            detail = `${spec.action} verified (${beforeVal.slice(0, 28)} -> ${afterVal.slice(0, 36)})`;
          } else {
            detail = `${spec.action} verified on ${spec.selector}`;
          }

          passed = true;
        } catch (err) {
          passed = false;
          detail = err instanceof Error ? err.message : String(err);
          failures.push(`${spec.name}: ${detail}`);
        }

        const check: VerificationCheck = {
          id: `${blueprint.sectionId}-${spec.name.replace(/\W+/g, "-").toLowerCase()}-${Date.now()}`,
          sectionId: blueprint.sectionId,
          name: spec.name,
          selector: spec.selector,
          action: spec.action,
          passed,
          detail,
          rect: rect ?? sectionRect ?? undefined,
          latencyMs: Date.now() - t0,
          ts: Date.now(),
          agentId
        };
        checks.push(check);
        onCheck(check);

        if (rect ?? sectionRect) {
          onAction({
            agentId,
            sectionId: blueprint.sectionId,
            selector: spec.selector,
            action: spec.action,
            label: passed ? `PASS: ${spec.name}` : `FAIL: ${spec.name}`,
            rect: (rect ?? sectionRect)!,
            passed,
            detail
          });
        }
      }

      // 3. Console & Runtime Error Check
      const runtimeErrors = [
        ...consoleErrors,
        ...layoutInfo.swarmErrors.map((e) => `${e.section}: ${e.message}`)
      ];
      const consolePassed = runtimeErrors.length === 0;
      const consoleCheck: VerificationCheck = {
        id: `${blueprint.sectionId}-console-${Date.now()}`,
        sectionId: blueprint.sectionId,
        name: "Zero runtime / console errors",
        selector: sectionSelector,
        action: "console",
        passed: consolePassed,
        detail: consolePassed ? "0 runtime errors" : runtimeErrors.slice(0, 2).join(" | "),
        rect: sectionRect ?? undefined,
        latencyMs: 2,
        ts: Date.now(),
        agentId
      };
      checks.push(consoleCheck);
      onCheck(consoleCheck);
      if (!consolePassed) failures.push(`Runtime error: ${consoleCheck.detail}`);

      // Capture real visual proof screenshot of the verified section
      let screenshotPath: string | null = null;
      if (failures.length === 0) {
        try {
          const outFile = path.join(screenshotsDir, `${blueprint.sectionId}.png`);
          const secLoc = page.locator(sectionSelector).first();
          await secLoc.screenshot({ path: outFile });
          screenshotPath = outFile;
        } catch {
          // Non-fatal if screenshot skipped
        }
      }

      return {
        passed: failures.length === 0,
        checks,
        failures,
        sectionRect,
        screenshotPath
      };
    } finally {
      page.off("pageerror", onPageError);
      page.off("console", onConsole);
    }
  }

  private async measureElement(page: Page, selector: string): Promise<Rect | null> {
    try {
      return await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          x: Math.round(r.left + window.scrollX),
          y: Math.round(r.top + window.scrollY),
          width: Math.max(16, Math.round(r.width)),
          height: Math.max(16, Math.round(r.height))
        };
      }, selector);
    } catch {
      return null;
    }
  }

  private async readElementState(page: Page, selector: string): Promise<string> {
    try {
      return await page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return "<missing>";
        const style = window.getComputedStyle(el);
        const hidden =
          style.display === "none" ||
          style.visibility === "hidden" ||
          el.hasAttribute("hidden");
        const val =
          el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
            ? el.value
            : (el.textContent ?? "").trim();
        return `${hidden ? "[hidden]" : "[visible]"} ${val}`;
      }, selector);
    } catch {
      return "<error>";
    }
  }

  async closeAll(): Promise<void> {
    for (const { context } of this.contexts.values()) {
      await context.close().catch(() => {});
    }
    this.contexts.clear();
    if (this.browser) {
      await this.browser.close().catch(() => {});
      this.browser = null;
    }
  }
}
