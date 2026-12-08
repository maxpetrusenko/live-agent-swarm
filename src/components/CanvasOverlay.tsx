import type { AgentState, Rect, RippleEffect } from "../types";

interface CanvasOverlayProps {
  activeBoxes: Array<{
    agent: AgentState;
    box: Rect;
    tone: "active" | "verified" | "error" | "lock";
  }>;
  ripples: RippleEffect[];
  canvasWidth: number;
  canvasHeight: number;
}

const TONE_COLOR: Record<"active" | "verified" | "error" | "lock", string> = {
  active: "#0D99FF",
  verified: "#059669",
  error: "#E5484D",
  lock: "#D97706"
};

export function CanvasOverlay({
  activeBoxes,
  ripples,
  canvasWidth,
  canvasHeight
}: CanvasOverlayProps) {
  return (
    <div className="canvas-overlay">
      <svg width={canvasWidth} height={canvasHeight}>
        {activeBoxes.map(({ agent, box, tone }) => {
          const stroke = TONE_COLOR[tone];
          const corners: Array<[number, number]> = [
            [box.x, box.y],
            [box.x + box.width, box.y],
            [box.x, box.y + box.height],
            [box.x + box.width, box.y + box.height]
          ];
          return (
            <g key={`box-${agent.id}`}>
              {/* Crisp red alignment guides to left/top canvas axis like swarm-site */}
              <line
                x1={0}
                x2={canvasWidth}
                y1={box.y}
                y2={box.y}
                stroke="#F24E1E"
                strokeWidth={0.85}
                opacity={tone === "active" ? 0.32 : 0}
              />
              <line
                x1={box.x}
                x2={box.x}
                y1={0}
                y2={canvasHeight}
                stroke="#F24E1E"
                strokeWidth={0.85}
                opacity={tone === "active" ? 0.25 : 0}
              />

              {/* Dashed ruler connectors */}
              <line
                x1={0}
                x2={box.x}
                y1={box.y + box.height / 2}
                y2={box.y + box.height / 2}
                stroke={stroke}
                strokeWidth={1}
                strokeDasharray="2 2"
                opacity={0.55}
              />
              <line
                x1={box.x + box.width / 2}
                x2={box.x + box.width / 2}
                y1={0}
                y2={box.y}
                stroke={stroke}
                strokeWidth={1}
                strokeDasharray="2 2"
                opacity={0.4}
              />

              {tone === "error" && (
                <rect
                  x={box.x}
                  y={box.y}
                  width={box.width}
                  height={box.height}
                  fill="rgba(229, 72, 77, 0.09)"
                />
              )}

              <rect
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                fill="none"
                stroke={stroke}
                strokeWidth={tone === "error" ? 1.8 : 1.1}
              />

              {corners.map(([cx, cy], idx) => (
                <rect
                  key={idx}
                  x={cx - 3.5}
                  y={cy - 3.5}
                  width={7}
                  height={7}
                  fill="#FFFFFF"
                  stroke={stroke}
                  strokeWidth={1.1}
                />
              ))}
            </g>
          );
        })}
      </svg>

      {/* Dimension & verification badges */}
      {activeBoxes.map(({ agent, box, tone }) => {
        const bg = TONE_COLOR[tone];
        const label =
          tone === "error"
            ? `${agent.name}: FAIL (${Math.round(box.width)} x ${Math.round(box.height)})`
            : tone === "verified"
              ? `${agent.name}: PASS (${Math.round(box.width)} x ${Math.round(box.height)})`
              : tone === "lock"
                ? `LOCK ${agent.name}`
                : `${Math.round(box.width)} x ${Math.round(box.height)}`;
        return (
          <div
            key={`badge-${agent.id}`}
            className="dim-badge"
            style={{
              left: box.x + box.width / 2,
              top: box.y + box.height + 6,
              background: bg
            }}
          >
            {label}
          </div>
        );
      })}

      {/* Real click & verification ripples */}
      {ripples.map((r) => (
        <div
          key={r.id}
          className="click-ripple"
          style={{
            left: r.x,
            top: r.y,
            color: r.color
          }}
        />
      ))}
    </div>
  );
}
