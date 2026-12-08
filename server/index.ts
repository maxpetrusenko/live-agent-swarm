import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { WebSocket, WebSocketServer } from "ws";
import { SwarmEngine } from "./swarmEngine.js";
import type { ProviderId } from "./types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT ?? 4177);

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

const engine = new SwarmEngine(projectRoot, PORT);

// Serve the live built website directly from disk
app.get("/site", (_req, res) => {
  const indexPath = engine.getDistIndexPath();
  res.setHeader("Cache-Control", "no-store, must-revalidate");
  if (!fs.existsSync(indexPath)) {
    res
      .status(200)
      .type("html")
      .send(
        `<!doctype html><html><body style="font-family:sans-serif;padding:48px;color:#525B68;background:#F8F9FA">No build yet. Launch the swarm to build this site live.</body></html>`
      );
    return;
  }
  res.sendFile(indexPath);
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, port: PORT, ts: Date.now() });
});

app.get("/api/snapshot", (_req, res) => {
  res.json(engine.getSnapshot());
});

app.post("/api/run", async (req, res) => {
  try {
    const { prompt, provider, agentCount } = req.body ?? {};
    const validProvider: ProviderId =
      provider === "claude" || provider === "codex" || provider === "deepseek"
        ? provider
        : "deepseek";
    const count = Number.isFinite(Number(agentCount)) ? Number(agentCount) : 8;
    const snap = await engine.startRun({
      prompt: typeof prompt === "string" ? prompt : undefined,
      provider: validProvider,
      agentCount: count
    });
    res.json(snap);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : String(err)
    });
  }
});

app.post("/api/stop", (_req, res) => {
  engine.stopCurrentRun();
  res.json({ ok: true, snapshot: engine.getSnapshot() });
});

app.post("/api/agents/:id/pause", (req, res) => {
  const agent = engine.pauseAgent(req.params.id);
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }
  res.json(agent);
});

app.post("/api/agents/:id/resume", (req, res) => {
  const agent = engine.resumeAgent(req.params.id);
  if (!agent) {
    res.status(404).json({ error: "Agent not found" });
    return;
  }
  res.json(agent);
});

app.post("/api/agents/:id/redirect", (req, res) => {
  const { instruction, sectionId } = req.body ?? {};
  if (!instruction || typeof instruction !== "string") {
    res.status(400).json({ error: "instruction is required" });
    return;
  }
  const task = engine.redirectAgent(
    req.params.id,
    instruction.trim(),
    typeof sectionId === "string" ? sectionId : undefined
  );
  if (!task) {
    res.status(404).json({ error: "Agent or target section not found" });
    return;
  }
  res.json(task);
});

app.post("/api/fault", async (req, res) => {
  const sectionId =
    typeof req.body?.sectionId === "string" ? req.body.sectionId : "pricing";
  const result = await engine.injectRealFault(sectionId);
  if (!result) {
    res.status(400).json({ error: "No built section available for fault injection" });
    return;
  }
  res.json(result);
});

app.get("/api/screenshots/:file", (req, res) => {
  const safeName = path.basename(req.params.file);
  const fullPath = path.join(projectRoot, "workspace", "screenshots", safeName);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: "Screenshot not found" });
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(fullPath);
});

// Serve built SPA if dist-web exists
const distWeb = path.join(projectRoot, "dist-web");
if (fs.existsSync(distWeb)) {
  app.use(express.static(distWeb));
  app.get("/{*splat}", (_req, res) => {
    res.sendFile(path.join(distWeb, "index.html"));
  });
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

wss.on("connection", (ws: WebSocket) => {
  const unsubscribe = engine.subscribe((msg) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  });
  ws.on("close", () => {
    unsubscribe();
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[swarm-server] listening on http://127.0.0.1:${PORT}`);
  console.log(`[swarm-server] live built site at http://127.0.0.1:${PORT}/site`);
});

process.on("SIGINT", async () => {
  await engine.shutdown();
  process.exit(0);
});

process.on("SIGTERM", async () => {
  await engine.shutdown();
  process.exit(0);
});
