import { useCallback, useEffect, useRef, useState } from "react";
import type {
  ProviderId,
  RippleEffect,
  ServerMessage,
  SwarmSnapshot
} from "../types";

function getWsUrl(): string {
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}/ws`;
}

export function useSwarmSocket() {
  const [snapshot, setSnapshot] = useState<SwarmSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [ripples, setRipples] = useState<RippleEffect[]>([]);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (!closed) {
          setConnected(true);
          setError(null);
        }
      };

      ws.onclose = () => {
        if (!closed) {
          setConnected(false);
          reconnectTimer = window.setTimeout(connect, 1200);
        }
      };

      ws.onerror = () => {
        if (!closed) {
          setError("WebSocket reconnecting...");
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as ServerMessage;
          if (msg.type === "snapshot") {
            setSnapshot(msg.payload);
            return;
          }

          if (msg.type === "ripple") {
            const rip = msg.payload;
            setRipples((prev) => [...prev.slice(-24), rip]);
            window.setTimeout(() => {
              setRipples((prev) => prev.filter((r) => r.id !== rip.id));
            }, 900);
            return;
          }

          setSnapshot((prev) => {
            if (!prev) return prev;
            switch (msg.type) {
              case "agent_update": {
                const exists = prev.agents.some((a) => a.id === msg.payload.id);
                const agents = exists
                  ? prev.agents.map((a) => (a.id === msg.payload.id ? msg.payload : a))
                  : [...prev.agents, msg.payload];
                return { ...prev, agents };
              }
              case "section_update": {
                const exists = prev.sections.some(
                  (s) => s.sectionId === msg.payload.sectionId
                );
                const sections = exists
                  ? prev.sections.map((s) =>
                      s.sectionId === msg.payload.sectionId ? msg.payload : s
                    )
                  : [...prev.sections, msg.payload].sort((a, b) => a.order - b.order);
                return { ...prev, sections };
              }
              case "task_update": {
                const exists = prev.tasks.some((t) => t.id === msg.payload.id);
                const tasks = exists
                  ? prev.tasks.map((t) => (t.id === msg.payload.id ? msg.payload : t))
                  : [...prev.tasks, msg.payload];
                return { ...prev, tasks };
              }
              case "locks_update":
                return { ...prev, locks: msg.payload };
              case "span_update": {
                const exists = prev.spans.some((s) => s.id === msg.payload.id);
                const spans = exists
                  ? prev.spans.map((s) => (s.id === msg.payload.id ? msg.payload : s))
                  : [...prev.spans, msg.payload];
                return { ...prev, spans };
              }
              case "check_update":
                return {
                  ...prev,
                  checks: [...prev.checks.slice(-120), msg.payload]
                };
              case "metrics_update":
                return { ...prev, metrics: msg.payload };
              case "event":
                return {
                  ...prev,
                  recentEvents: [...prev.recentEvents.slice(-80), msg.payload]
                };
              default:
                return prev;
            }
          });
        } catch {
          // Ignore malformed WS message
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  const startRun = useCallback(
    async (opts: { prompt: string; provider: ProviderId; agentCount: number }) => {
      setError(null);
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(opts)
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Failed to start swarm");
      }
    },
    []
  );

  const stopRun = useCallback(async () => {
    await fetch("/api/stop", { method: "POST" });
  }, []);

  const pauseAgent = useCallback(async (agentId: string) => {
    await fetch(`/api/agents/${encodeURIComponent(agentId)}/pause`, {
      method: "POST"
    });
  }, []);

  const resumeAgent = useCallback(async (agentId: string) => {
    await fetch(`/api/agents/${encodeURIComponent(agentId)}/resume`, {
      method: "POST"
    });
  }, []);

  const redirectAgent = useCallback(
    async (agentId: string, instruction: string, sectionId?: string) => {
      const res = await fetch(`/api/agents/${encodeURIComponent(agentId)}/redirect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction, sectionId })
      });
      return res.ok;
    },
    []
  );

  const injectFault = useCallback(async (sectionId = "pricing") => {
    await fetch("/api/fault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionId })
    });
  }, []);

  return {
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
  };
}
