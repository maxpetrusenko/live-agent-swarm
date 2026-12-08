# Post, Video, and Repo Launch Kit: Live Agent Swarm Studio

Everything needed to publish the repo, record a clean high-impact demo video, and ship posts on X, LinkedIn, and Medium.

## 1. 60-Second Video Shot List (Screen Recording Guide)

Record at `1440x900` or `1920x1080` light mode, 60fps. Open `http://127.0.0.1:4177`.

1. **0:00 - 0:06 (The Hook)**
   - Frame the blank Figma-style architectural canvas with precision pixel rulers and 8 colored cursors resting in standby.
   - Voiceover: *"You saw the viral Swarm website where colored cursors build a page as you scroll. That was a scripted animation. I built the real version where actual AI agents write real files and test them in parallel headless browsers."*
2. **0:06 - 0:22 (Real Parallel Build)**
   - Click **Launch Swarm** (8 agents or 12 agents).
   - Watch 6+ colored cursors fly into separate sections at once, acquiring locks, drawing selection frames with live `W x H` dimension badges, and streaming real HTML, CSS, and JS directly into the DOM.
   - Voiceover: *"Every cursor is a real agent holding a section lock, streaming code to disk, and compiling the live site."*
3. **0:22 - 0:34 (Parallel Playwright BrowserContexts)**
   - As sections finish, watch the QA cursors (`Ken`, `Barbara`) land on real buttons, sliders, billing toggles, and FAQ triggers with green click ripples and `PASS` dimension badges.
   - Voiceover: *"The second a section lands on disk, independent Playwright BrowserContexts click every control, test state changes, and check overflow in parallel without stealing mouse focus."*
4. **0:34 - 0:46 (Real Fault Injection + Auto-Recovery)**
   - Click **Inject Fault** in the top bar.
   - Show `#pricing` flash red as a QA cursor catches the broken handler and horizontal overflow on disk, then watch a Fixer cursor acquire the lock, patch the real file, and turn the section green again.
   - Voiceover: *"When something actually breaks, Playwright catches the exact trace, flags it red on the canvas, and dispatches a fixer agent to patch and re-verify."*
5. **0:46 - 0:54 (Pause, Inspect, Live Redirect)**
   - Click any colored cursor directly on the canvas to open the **Agent Inspector**. Show real tokens, cost, latency, and logs. Type a quick redirect (e.g., *"Change the hero headline to mention 20 parallel cursors"*) and hit **Redirect**.
6. **0:54 - 1:00 (Proof + Built Site)**
   - Expand **Concurrency & Checks** at the bottom to show the overlapping Gantt execution timeline and `28/28` deterministic Playwright checks, then click **Built Site** to open the compiled `/site` page and interact with it live.

## 2. X / Twitter Thread Draft

**Post 1 (Attach 60s video):**
Everyone loved the viral multi-cursor Swarm landing page demo.

The only catch: it was a scripted scroll animation.

So I built the real thing. 8 to 20 real AI agents writing real HTML/CSS/JS files concurrently, verified live by parallel Playwright BrowserContexts, rendered on a Figma-style multi-cursor canvas.

Zero fake animations. Every cursor move is a real execution event.

Here is how it works and the repo:

**Post 2 (Architecture):**
Under the hood, four pieces keep it fast and honest:

1. Shared task DAG + FIFO resource locks per section so agents never overwrite each other.
2. Hybrid execution: scaffolding, bundling, and DOM assertions run deterministically in milliseconds; LLMs only run when authoring or fixing real bugs.
3. Independent Playwright `BrowserContext` per QA agent so multiple browsers click buttons, type into forms, and measure layout geometry simultaneously without stealing focus.
4. Real failure recovery: if a check fails (or you hit Inject Fault), the section flashes red with the exact trace, a fixer agent patches the file on disk, and Playwright re-verifies.

**Post 3 (Control + Proof):**
You can click any moving cursor on the canvas to inspect its logs, token cost, and lock state, pause or resume it, or redirect it live with a new instruction.

The bottom dock tracks overlapping execution timestamps on a Gantt chart plus deterministic Playwright check results, so completion is proven by real assertions instead of an agent claiming "done".

**Post 4 (Repo link):**
Open-sourced the whole stack (Node + TypeScript + React + Playwright + WebSockets, works with DeepSeek streaming, Claude CLI, or Codex CLI):

`https://github.com/maxpetrusenko/live-agent-swarm`

Run `pnpm install && pnpm build && pnpm start` and watch a real swarm build and test a site in ~20 seconds.

## 3. LinkedIn / Short Blog Post Draft

**Headline:** Turning a Scripted Multi-Cursor Demo Into a Real Parallel AI Agent Execution System

A few weeks ago, the `swarm-site` demo made the rounds: dozens of colored Figma-style cursors racing down a page, drawing boxes and typing copy as you scrolled. It looked like the future of software engineering, except underneath it was a choreographed frontend animation.

I wanted to know what it takes to make that exact visual experience real.

The hard part is not drawing cursors. The hard part is running 6 to 20+ independent AI agents concurrently without them corrupting shared files, fighting over OS mouse focus, or hallucinating that broken code works.

So I built **Live Agent Swarm Studio**:

- **Real concurrency with locks and a task DAG**: Builder agents claim independent website sections through a FIFO lock manager, stream real HTML/CSS/JS to disk, and trigger a deterministic local bundler (`workspace/dist/index.html`).
- **Parallel isolated Playwright BrowserContexts**: The moment a component is written, QA browser agents spin up isolated Chromium contexts at `1200x900`. Multiple browser agents click toggles, adjust sliders, type into forms, measure bounding boxes, and check for console errors or horizontal overflow at the exact same time, streaming real `(x, y)` coordinates back to the shared canvas.
- **Deterministic completion and visible recovery**: An agent cannot simply claim a section is done. Playwright tests every interactive state transition. When a real check fails (or when you click "Inject Fault" to break a file on disk), the canvas highlights the exact failure in red, dispatches a fixer agent with the Playwright stack trace, patches the file, and re-runs verification.
- **Live operator control**: Click any colored cursor to inspect its live logs, latency, and USD cost, pause or resume that worker, or redirect it on the fly.

Every run records overlapping execution spans, peak concurrency, median action latency, total cost, and deterministic pass/fail checks.

Full code and benchmark script are in the repo: `https://github.com/maxpetrusenko/live-agent-swarm`
