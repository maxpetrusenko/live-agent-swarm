import type { AgentState, Rect } from "../types";

interface RulersProps {
  artboardLeft: number;
  artboardTop: number;
  scrollY: number;
  viewportW: number;
  viewportH: number;
  activeBoxes: Array<{ agent: AgentState; box: Rect }>;
}

const RULER_SIZE = 20;

export function Rulers({
  artboardLeft,
  artboardTop,
  scrollY,
  viewportW,
  viewportH,
  activeBoxes
}: RulersProps) {
  const step = 100;
  const topWidth = Math.max(400, viewportW - RULER_SIZE);
  const leftHeight = Math.max(400, viewportH - 104);

  const originX = artboardLeft - RULER_SIZE;
  const originY = artboardTop - scrollY;

  const startX = Math.floor(-originX / step) * step;
  const topTicks: React.ReactNode[] = [];
  for (let x = startX; originX + x < topWidth; x += step / 2) {
    const px = originX + x;
    if (px < 0) continue;
    const major = x % step === 0;
    topTicks.push(
      <line
        key={`tx-${x}`}
        x1={px}
        x2={px}
        y1={major ? 12 : 16}
        y2={RULER_SIZE}
        stroke="#9BA5B4"
        strokeWidth={1}
      />
    );
    if (major) {
      topTicks.push(
        <text key={`tl-${x}`} x={px + 3} y={10} className="rtext">
          {x}
        </text>
      );
    }
  }

  const startY = Math.floor(-originY / step) * step;
  const leftTicks: React.ReactNode[] = [];
  for (let y = startY; originY + y < leftHeight; y += step / 2) {
    const py = originY + y;
    if (py < 0) continue;
    const major = y % step === 0;
    leftTicks.push(
      <line
        key={`ly-${y}`}
        y1={py}
        y2={py}
        x1={major ? 12 : 16}
        x2={RULER_SIZE}
        stroke="#9BA5B4"
        strokeWidth={1}
      />
    );
    if (major) {
      leftTicks.push(
        <text
          key={`ll-${y}`}
          x={10}
          y={py - 3}
          className="rtext"
          transform={`rotate(-90 10 ${py - 3})`}
        >
          {y}
        </text>
      );
    }
  }

  return (
    <>
      <div className="ruler-corner">px</div>
      <div className="ruler ruler-top">
        <svg width={topWidth} height={RULER_SIZE}>
          {activeBoxes.map(({ agent, box }) => {
            const x = originX + box.x;
            return (
              <g key={`rx-${agent.id}`}>
                <rect
                  x={x}
                  y={0}
                  width={Math.max(4, box.width)}
                  height={RULER_SIZE}
                  fill="rgba(13, 153, 255, 0.18)"
                />
                <text x={x + 3} y={10} className="rtext rsel">
                  {Math.round(box.x)}
                </text>
              </g>
            );
          })}
          {topTicks}
        </svg>
      </div>
      <div className="ruler ruler-left">
        <svg width={RULER_SIZE} height={leftHeight}>
          {activeBoxes.map(({ agent, box }) => {
            const y = originY + box.y;
            return (
              <rect
                key={`ry-${agent.id}`}
                x={0}
                y={y}
                width={RULER_SIZE}
                height={Math.max(4, box.height)}
                fill="rgba(13, 153, 255, 0.18)"
              />
            );
          })}
          {leftTicks}
        </svg>
      </div>
    </>
  );
}
