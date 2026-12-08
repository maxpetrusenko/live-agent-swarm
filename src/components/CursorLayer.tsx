import { useEffect, useRef, useState } from "react";
import type { AgentState, CursorTool } from "../types";

interface CursorTarget {
  agent: AgentState;
  targetX: number;
  targetY: number;
}

interface CursorLayerProps {
  targets: CursorTarget[];
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
}

function CursorGlyph({ tool, color }: { tool: CursorTool; color: string }) {
  if (tool === "text") {
    return (
      <svg className="swarm-cursor-svg" width="18" height="22" viewBox="0 0 18 22">
        <path
          d="M5 3H13M5 19H13M9 3V19"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (tool === "crosshair") {
    return (
      <svg className="swarm-cursor-svg" width="22" height="22" viewBox="0 0 22 22">
        <path
          d="M11 2V20M2 11H20"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M11 2V20M2 11H20"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (tool === "verify") {
    return (
      <svg className="swarm-cursor-svg" width="22" height="24" viewBox="0 0 22 24">
        <path
          d="M2.5 2L17.5 11.2L10.6 12.8L7.2 19.5L2.5 2Z"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="16.5" cy="17.5" r="4.5" fill="#059669" stroke="#FFFFFF" strokeWidth="1.3" />
        <path
          d="M14.7 17.5L16 18.8L18.4 16.3"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (tool === "fix") {
    return (
      <svg className="swarm-cursor-svg" width="22" height="24" viewBox="0 0 22 24">
        <path
          d="M2.5 2L17.5 11.2L10.6 12.8L7.2 19.5L2.5 2Z"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="16.5" cy="17.5" r="4.5" fill="#E5484D" stroke="#FFFFFF" strokeWidth="1.3" />
        <path
          d="M14.8 17.5H18.2M16.5 15.8V19.2"
          stroke="#FFFFFF"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg className="swarm-cursor-svg" width="20" height="22" viewBox="0 0 20 22">
      <path
        d="M2.2 1.8L17.4 11.2L10.4 12.7L7.1 19.6L2.2 1.8Z"
        fill={color}
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CursorLayer({
  targets,
  selectedAgentId,
  onSelectAgent
}: CursorLayerProps) {
  const posRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const targetsRef = useRef<CursorTarget[]>(targets);
  targetsRef.current = targets;

  const [, setTick] = useState(0);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const alpha = 1 - Math.exp(-dt * 11);
      let moved = false;

      for (const item of targetsRef.current) {
        const cur = posRef.current.get(item.agent.id);
        if (!cur) {
          posRef.current.set(item.agent.id, {
            x: item.targetX,
            y: item.targetY
          });
          moved = true;
          continue;
        }
        const dx = item.targetX - cur.x;
        const dy = item.targetY - cur.y;
        if (Math.abs(dx) > 0.35 || Math.abs(dy) > 0.35) {
          cur.x += dx * alpha;
          cur.y += dy * alpha;
          moved = true;
        } else {
          cur.x = item.targetX;
          cur.y = item.targetY;
        }
      }

      if (moved) {
        setTick((t) => (t + 1) % 100000);
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="cursor-layer">
      {targets.map(({ agent, targetX, targetY }) => {
        const pos = posRef.current.get(agent.id) ?? { x: targetX, y: targetY };
        const isSelected = selectedAgentId === agent.id;
        return (
          <div
            key={agent.id}
            className={`swarm-cursor${agent.cursor.pressing ? " pressing" : ""}${isSelected ? " selected" : ""}`}
            style={{
              transform: `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelectAgent(agent.id);
            }}
            title={`Click to inspect ${agent.name} (${agent.role})`}
          >
            <CursorGlyph tool={agent.cursor.tool} color={agent.color} />
            <div
              className="swarm-cursor-tag"
              style={{
                background: agent.paused ? "#556070" : agent.color
              }}
            >
              <span>{agent.name}</span>
              <span className="swarm-cursor-action">
                {agent.paused ? "PAUSED" : agent.cursor.actionLabel}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
