# Post & Video Kit: Live Agent Swarm Studio

Ready-to-post drafts (humanized, no fluff) plus the recorded assets in `docs/assets/`:
- `docs/assets/swarm-demo.mp4` — 1280x800 screen recording of a real multi-cursor build, parallel Playwright clicks, real fault injection, and auto-recovery (upload directly to X or LinkedIn).
- `docs/assets/swarm-demo.gif` — compressed animated GIF embedded at the top of `README.md`.

---

## 1. X / Twitter Thread (Copy-Paste Ready)

**Post 1 (attach `docs/assets/swarm-demo.mp4`):**
Everyone shared that viral Swarm landing page where colored Figma cursors race down the screen building a website.

It looked great, except it was a scripted scroll animation. Nothing was running.

I built the real version. 8+ AI agents writing real HTML, CSS, and JS files to disk at the same time, tested live by parallel headless Playwright browsers, rendered on a shared multi-cursor canvas.

No pre-baked animations. Every cursor move, selection box, and click ripple is a real backend event.

Repo + how it actually works:

**Post 2:**
Drawing cursors is the easy part. Running parallel agents without them trampling each other is where things actually break.

Four pieces hold it together:

- Per-section FIFO locks + a task dependency graph so two agents never overwrite the same file.
- Deterministic local bundling and DOM assertions. LLMs only run when authoring a section or diagnosing a real failure, not for boilerplate steps.
- One isolated Playwright `BrowserContext` per QA worker. Multiple headless browsers click toggles, drag sliders, and type into inputs at the same time without fighting over OS mouse or keyboard focus.
- Real fault recovery. Hit "Inject Fault" (or let a real bug slip in) and Playwright catches the exact trace, flashes the section red on the canvas, and dispatches a fixer agent to patch disk and re-verify.

**Post 3:**
You can click any moving cursor on the canvas to inspect its logs, token count, latency, and USD cost. You can pause it, resume it, or redirect it mid-run with a new prompt.

A run only counts as done when every Playwright assertion passes with zero console errors and zero horizontal overflow. An agent saying "looks good" does not count.

Full build + 28 deterministic browser checks runs in ~6.5 seconds (14.6 seconds including live fault injection and auto-recovery) for about one cent on DeepSeek streaming. Also supports Claude CLI and Codex CLI.

**Post 4:**
Full code is MIT licensed here:
https://github.com/maxpetrusenko/live-agent-swarm

Run `pnpm install && pnpm build && pnpm start`, open localhost:4177, and watch real cursors build and debug a site live.

---

## 2. LinkedIn Post (Copy-Paste Ready)

Attach `docs/assets/swarm-demo.mp4` directly as native video.

That viral multi-cursor Swarm website demo from a while back stuck with me. Colored cursors racing down a page, drawing bounding boxes, typing copy, assembling a full site in seconds.

The catch was that it was a scripted scroll animation. There were no agents running behind it.

I wanted to see what happens if you keep that visual interface, but wire real concurrent execution underneath.

Turns out the cursor layer is trivial. Three real problems show up immediately once 6 to 20 agents actually run in parallel:

1. File collisions and CSS drift. Parallel writers will happily clobber each other's files or produce mismatched styling that looks like six different websites glued together. Giving every section a FIFO resource lock and a shared Swiss design-system stylesheet solved both, and cut build time in half because agents stopped burning tokens writing boilerplate CSS.
2. Focus stealing. If multiple browser agents test a live page on the same desktop, they steal mouse and keyboard focus. Running each QA agent inside its own isolated Playwright BrowserContext lets them click toggles, drag sliders, type into forms, and measure bounding boxes concurrently while streaming real (x, y) coordinates back to the canvas.
3. Fake completion. Agents love claiming a component works when a click handler is silently broken. Here, nothing turns green until Playwright clicks the actual controls, asserts state changes in the DOM, and verifies zero console errors and zero horizontal overflow.

I also added a live "Inject Fault" button that corrupts a real section on disk mid-demo. You watch a QA cursor hit the broken button, flash the section red with the exact trace, and trigger a fixer agent that locks the section, patches the file, recompiles, and turns it green again.

You can click any moving cursor at any time to inspect its logs, token usage, and cost, pause it, or redirect it live.

Measured on a full 6-section interactive site:
- 6.5 seconds for the initial build + 28/28 Playwright checks (14.6 seconds including injected fault recovery)
- 6 simultaneous active workers with 33 verified overlapping execution span pairs
- 85 ms median action latency
- $0.0115 total cost on DeepSeek streaming (also wired for Claude CLI and Codex CLI)

Code and benchmark script are public on GitHub:
https://github.com/maxpetrusenko/live-agent-swarm

---

## 3. 45-Second Voiceover Script (If Recording Narration Over `swarm-demo.mp4`)

- **0:00-0:07**: "You probably saw the viral Swarm website where colored cursors build a page as you scroll. That was a scripted animation. This is the real version."
- **0:07-0:18**: "Every cursor here is a real agent holding a section lock, streaming real HTML, CSS, and JavaScript to disk, and compiling the page live."
- **0:18-0:28**: "The second a section lands, isolated Playwright BrowserContexts jump in at the same time—clicking buttons, dragging sliders, typing into forms—without stealing focus."
- **0:28-0:38**: "Watch what happens when I inject a real bug onto disk. Playwright catches the broken handler, flashes the section red, and dispatches a fixer cursor to patch the file and re-verify."
- **0:38-0:45**: "Under fifteen seconds including fault recovery, twenty-eight deterministic checks, about one cent to run. Full repo is open source."
