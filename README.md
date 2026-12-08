# Live Agent Swarm Studio

A real-time multi-cursor AI agent swarm execution system with parallel isolated Playwright `BrowserContext` verification, resource locking, live operator control (pause, resume, redirect), and a Figma-inspired spatial canvas.

Inspired visually by [`califa/swarm-site`](https://github.com/califa/swarm-site), rebuilt underneath with **real concurrent execution**, **real disk artifacts**, and **deterministic browser verification** rather than scripted animation.

![Live Agent Swarm building, verifying, and recovering a real site](./docs/assets/swarm-demo.gif)

*Unscripted live capture: 8 concurrent agents streaming real HTML/CSS/JS to disk, running parallel isolated Playwright `BrowserContext` assertions, catching a real injected disk fault on `#pricing`, and auto-patching it back to green.*

> Full-resolution video (`docs/assets/swarm-demo.mp4`), social post drafts (`docs/post-and-video-kit.md`), and full-page built site capture (`docs/assets/built-site-full.png`) are included in the repo.

## What Makes It Real

1. **Unbounded concurrent agents (5 to 20+ and beyond)**: Launches independent builder, Playwright QA browser, and auto-fixer workers driven by a shared task dependency DAG and FIFO section `LockManager` (no artificial agent count cap).
2. **Every visible action maps to a real event**: Every cursor glide, bounding box, typing caret, click ripple, lock badge, and red failure highlight is streamed over WebSocket from real backend execution events with millisecond timestamps.
3. **Zero focus stealing via isolated BrowserContexts**: Each Playwright QA agent runs in its own isolated headless Chromium `BrowserContext` (`1200x900`), clicking buttons, toggling billing switches, typing into inputs, measuring live DOM rects, and checking overflow and console errors concurrently without fighting over OS mouse or keyboard focus.
4. **Progress-aware failure recovery**: Natural failures or one-click real disk fault injection (`Inject Fault`) flash the affected component red with the exact Playwright assertion trace, spawn a real `fix` task, acquire the section lock, patch the component files on disk, recompile `workspace/dist/index.html`, and keep recovering as long as progress is being made (halting only if genuinely stuck repeating the exact same error with zero improvement).
5. **Operator control at any moment**: Click any colored cursor on the canvas (or any agent pill in the top roster) to inspect its current task, lock, cost, token count, latency, and live logs, pause or resume the worker, or redirect it with a live instruction.
6. **Hybrid fast execution**: Deterministic operations (scaffolding, locking, HTML/CSS/JS assembly, Playwright DOM assertions, geometry checks) execute locally in milliseconds; LLM reasoning (DeepSeek streaming, Claude CLI `claude -p`, or Codex CLI `codex exec`) is reserved strictly for authoring, redirects, and diagnosing real bugs.

## Architecture

```text
Browser Canvas (React + Vite)
  ├── Precision Figma-style pixel rulers (X/Y live selection bands)
  ├── Live emerging DOM artboard (1200px real HTML/CSS/JS sections)
  ├── SVG selection boxes, corner handles, dimension badges, click ripples
  ├── 60fps clickable multi-cursor overlay (interpolated to real event coords)
  ├── Agent Inspector Drawer (Pause / Resume / Redirect / Cost / Logs)
  └── Telemetry & Proof Dock (Overlapping Gantt timeline + Playwright checks)
        ▲
        │ WebSocket (/ws) + REST (/api/*) + Live Built Site (/site)
        ▼
Swarm Orchestrator (Node.js + TypeScript + Express)
  ├── DAG Scheduler + FIFO Resource LockManager (server/locks.ts)
  ├── Real LLM Provider Layer: DeepSeek SSE / Claude CLI / Codex CLI (server/providers.ts)
  ├── Deterministic Disk Writer & Bundler -> workspace/dist/index.html (server/siteBuilder.ts)
  ├── Parallel Isolated Playwright BrowserContext Pool (server/playwrightPool.ts)
  └── Local Orca Runtime Telemetry Probe (server/orcaBridge.ts)
```

## Quick Start

```bash
pnpm install
pnpm build
pnpm start
# Or run persistently in the background:
pnpm start:bg
```

Open:
- **Live Swarm Studio**: `http://127.0.0.1:4177`
- **Live Built Website**: `http://127.0.0.1:4177/site`

For development with hot reload:

```bash
pnpm dev
# Studio on http://127.0.0.1:5177 (proxied to backend on :4177)
```

### LLM Provider Configuration

- **DeepSeek Stream (default, fastest TTFT for demos)**: requires `DEEPSEEK_API_KEY` in environment.
- **Claude CLI (subscription)**: uses local `claude -p --model haiku --output-format json`.
- **Codex CLI (OAuth)**: uses local `codex exec`.

### Run the Automated Concurrency & Verification Proof

With the server running on port `4177`:

```bash
pnpm benchmark
```

This runs a full multi-agent build from scratch, verifies overlapping real execution timestamps, injects a real broken handler and horizontal overflow bug onto disk, confirms Playwright detects the failure and a fixer agent patches and re-verifies it, and writes `benchmark-report.json`.

### Measured Prototype Benchmark (8 Agents, DeepSeek Stream + Parallel Playwright)

| Metric | Measured Result |
|---|---|
| Initial 6-section build + 28/28 Playwright checks | **6.5 s** (`$0.0097`) |
| Full run + real disk fault injection + auto-recovery | **14.6 s** (`$0.0115`) |
| Peak concurrent agents executing real work | **6** simultaneous agents |
| Overlapping cross-agent execution span pairs | **33** verified overlapping pairs |
| Total real actions / throughput | **259** actions (**17.79 actions/sec**) |
| Median action latency | **85 ms** |
| Failures detected / automatically recovered | **1 / 1** (100% recovery) |
| Deterministic Playwright checks passed | **28 / 28** (zero console errors, `0px` overflow) |
| Local Orca runtime integration | Connected (`runtimeState: ready`) |

## License

MIT
