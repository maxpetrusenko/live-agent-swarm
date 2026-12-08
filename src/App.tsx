import { useEffect, useMemo, useRef, useState } from "react";
import { AgentInspector } from "./components/AgentInspector";
import { CanvasOverlay } from "./components/CanvasOverlay";
import { CursorLayer } from "./components/CursorLayer";
import { LiveSiteCanvas } from "./components/LiveSiteCanvas";
import { Rulers } from "./components/Rulers";
import { TelemetryDrawer } from "./components/TelemetryDrawer";
import { TopBar } from "./components/TopBar";
import { useSwarmSocket } from "./hooks/useSwarmSocket";
import type { AgentState, ProviderId, Rect } from "./types";

const DEFAULT_PROMPT =
  "MeshFlow: a real-time multi-agent orchestration platform where parallel AI workers build, verify, and ship production software concurrently.";

export function App() {
  const {
    snapshot,
    connected,
    ripples,
    error,
    startRun,
    stopRun,
    pauseAgent,
    resumeAgent,
    redirectAgent,
    injectFault
  } = useSwarmSocket();

  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [agentCount, setAgentCount] = useState(8);
  const [provider, setProvider] = useState<ProviderId>("deepseek");
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [telemetryOpen, setTelemetryOpen] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const artboardRef = useRef<HTMLDivElement | null>(null);

  const [viewport, setViewport] = useState({
    w: window.innerWidth,
    h: window.innerHeight,
    scrollY: window.scrollY,
    artboardLeft: 60,
    artboardTop: 152,
    canvasHeight: 1600
  });

  // Track artboard geometry & scroll for precision Figma rulers
  useEffect(() => {
    const syncGeometry = () => {
      const ab = artboardRef.current;
      const cv = canvasRef.current;
      const abRect = ab?.getBoundingClientRect();
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        scrollY: window.scrollY,
        artboardLeft: abRect ? abRect.left : 60,
        artboardTop: abRect ? abRect.top + window.scrollY : 152,
        canvasHeight: cv ? Math.max(920, cv.scrollHeight) : 1600
      });
    };

    syncGeometry();
    const ro = new ResizeObserver(syncGeometry);
    if (canvasRef.current) ro.observe(canvasRef.current);
    window.addEventListener("resize", syncGeometry);
    window.addEventListener("scroll", syncGeometry, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncGeometry);
      window.removeEventListener("scroll", syncGeometry);
    };
  }, [snapshot?.sections]);

  // Resolve real DOM rectangles inside the live emerging website for pixel-accurate cursors & selection boxes
  const resolvedAgentVisuals = useMemo(() => {
    const agents = snapshot?.agents ?? [];
    const cv = canvasRef.current;
    const cvRect = cv?.getBoundingClientRect();

    const measureDom = (sectionId: string | null, selector: string | null): Rect | null => {
      if (!cv || !cvRect || !sectionId) return null;
      const secEl = cv.querySelector(`[data-swarm-section="${sectionId}"]`);
      if (!secEl) return null;
      const targetEl =
        selector && !selector.startsWith("[data-swarm-section")
          ? secEl.querySelector(selector) ?? secEl
          : secEl;
      const r = targetEl.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return null;
      return {
        x: Math.round(r.left - cvRect.left),
        y: Math.round(r.top - cvRect.top),
        width: Math.round(r.width),
        height: Math.round(r.height)
      };
    };

    const activeBoxes: Array<{
      agent: AgentState;
      box: Rect;
      tone: "active" | "verified" | "error" | "lock";
    }> = [];

    const cursorTargets = agents.map((agent) => {
      const domRect = measureDom(
        agent.cursor.targetSectionId,
        agent.cursor.targetSelector
      );
      const sectionRect = measureDom(agent.cursor.targetSectionId, null);

      let targetX = agent.cursor.x;
      let targetY = agent.cursor.y;
      let box: Rect | null = agent.cursor.box;

      if (agent.cursor.targetSelector && domRect) {
        // Exact Playwright/DOM selector hit!
        box = domRect;
        targetX = domRect.x + domRect.width * 0.5;
        targetY = domRect.y + domRect.height * 0.5;
      } else if (sectionRect && agent.cursor.targetSectionId) {
        // Map builder cursor's proportional position cleanly inside the real live section height
        const estBox = agent.cursor.box;
        const relX = estBox
          ? Math.max(0.05, Math.min(0.95, (agent.cursor.x - estBox.x) / Math.max(1, estBox.width)))
          : 0.4;
        const relY = estBox
          ? Math.max(0.08, Math.min(0.92, (agent.cursor.y - estBox.y) / Math.max(1, estBox.height)))
          : 0.35;
        box = {
          x: sectionRect.x + 8,
          y: sectionRect.y + 4,
          width: Math.max(100, sectionRect.width - 16),
          height: Math.max(48, sectionRect.height - 8)
        };
        targetX = sectionRect.x + relX * sectionRect.width;
        targetY = sectionRect.y + relY * sectionRect.height;
      }

      if (box && (agent.status === "running" || agent.status === "waiting-lock" || agent.cursor.boxTone === "error")) {
        activeBoxes.push({
          agent,
          box,
          tone: agent.cursor.boxTone
        });
      }

      return { agent, targetX, targetY };
    });

    return { cursorTargets, activeBoxes };
  }, [snapshot?.agents, snapshot?.sections, viewport.canvasHeight]);

  const selectedAgent =
    snapshot?.agents.find((a) => a.id === selectedAgentId) ?? null;

  return (
    <div>
      <TopBar
        prompt={prompt}
        onPromptChange={setPrompt}
        agentCount={agentCount}
        onAgentCountChange={setAgentCount}
        provider={provider}
        onProviderChange={setProvider}
        metrics={snapshot?.metrics ?? null}
        agents={snapshot?.agents ?? []}
        selectedAgentId={selectedAgentId}
        onSelectAgent={(id) =>
          setSelectedAgentId((prev) => (prev === id ? null : id))
        }
        onLaunch={() => void startRun({ prompt, provider, agentCount })}
        onStop={() => void stopRun()}
        onInjectFault={() => void injectFault("pricing")}
        connected={connected}
      />

      <Rulers
        artboardLeft={viewport.artboardLeft}
        artboardTop={viewport.artboardTop}
        scrollY={viewport.scrollY}
        viewportW={viewport.w}
        viewportH={viewport.h}
        activeBoxes={resolvedAgentVisuals.activeBoxes}
      />

      <main
        className="workspace-stage"
        onClick={() => setSelectedAgentId(null)}
      >
        {error && (
          <div
            style={{
              maxWidth: 1200,
              margin: "0 auto 14px",
              padding: "10px 14px",
              borderRadius: 8,
              border: "1px solid rgba(229,72,77,0.4)",
              background: "#FFF5F5",
              color: "#B91C1C",
              fontSize: 13
            }}
          >
            {error}
          </div>
        )}

        <div className="artboard-frame" ref={artboardRef}>
          <div className="artboard-label">
            <span>
              ARTBOARD: workspace/dist/index.html (1200px) |{" "}
              {snapshot?.sections.filter((s) => s.status === "verified").length ?? 0}/
              {snapshot?.sections.length ?? 0} sections Playwright verified
            </span>
            <span>
              Active Locks: {snapshot?.locks.length ?? 0} | Click any colored cursor to inspect, pause, or redirect
            </span>
          </div>

          <LiveSiteCanvas
            sections={snapshot?.sections ?? []}
            canvasRef={canvasRef}
          />

          <CanvasOverlay
            activeBoxes={resolvedAgentVisuals.activeBoxes}
            ripples={ripples}
            canvasWidth={1200}
            canvasHeight={viewport.canvasHeight}
          />

          <CursorLayer
            targets={resolvedAgentVisuals.cursorTargets}
            selectedAgentId={selectedAgentId}
            onSelectAgent={(id) => setSelectedAgentId(id)}
          />
        </div>
      </main>

      {selectedAgent && snapshot && (
        <AgentInspector
          agent={selectedAgent}
          tasks={snapshot.tasks}
          sections={snapshot.sections}
          onClose={() => setSelectedAgentId(null)}
          onPause={(id) => void pauseAgent(id)}
          onResume={(id) => void resumeAgent(id)}
          onRedirect={redirectAgent}
        />
      )}

      {snapshot && (
        <TelemetryDrawer
          open={telemetryOpen}
          onToggle={() => setTelemetryOpen((o) => !o)}
          metrics={snapshot.metrics}
          agents={snapshot.agents}
          spans={snapshot.spans}
          checks={snapshot.checks}
          onSelectAgent={(id) => setSelectedAgentId(id)}
        />
      )}
    </div>
  );
}
