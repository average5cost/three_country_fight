import React, { useEffect, useState } from 'react';
import type { ActionArrowView } from '@sgs/shared';

interface ActionArrowOverlayProps {
  activeArrow: ActionArrowView | null;
  hasPending: boolean;
}

interface ComputedArc {
  key: string;
  d: string;
  tx: number;
  ty: number;
  sx: number;
  sy: number;
}

const KIND_COLOR: Record<ActionArrowView['kind'], string> = {
  attack: '#ff634f',
  trick: '#f3c45d',
  skill: '#5cb3ff',
};

function computeArcs(arrow: ActionArrowView): ComputedArc[] {
  const fromEl = document.querySelector(`[data-seat-index="${arrow.fromSeat}"]`);
  if (!fromEl) return [];
  const fRect = fromEl.getBoundingClientRect();
  const fx = fRect.left + fRect.width / 2;
  const fy = fRect.top + fRect.height / 2;

  const arcs: ComputedArc[] = [];
  arrow.toSeats.forEach((toSeat, idx) => {
    const toEl = document.querySelector(`[data-seat-index="${toSeat}"]`);
    if (!toEl) return;
    const tRect = toEl.getBoundingClientRect();
    const txRaw = tRect.left + tRect.width / 2;
    const tyRaw = tRect.top + tRect.height / 2;

    const dx = txRaw - fx;
    const dy = tyRaw - fy;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) return;

    const ux = dx / dist;
    const uy = dy / dist;
    const startTrim = Math.min(36, dist * 0.16);
    const endTrim = Math.min(48, dist * 0.22);
    const sx = fx + ux * startTrim;
    const sy = fy + uy * startTrim;
    const tx = txRaw - ux * endTrim;
    const ty = tyRaw - uy * endTrim;

    // 轻微弧度，多目标（如南蛮入侵）时自然散开不重叠
    const sign = arrow.toSeats.length > 1 ? (idx % 2 === 0 ? 1 : -1) : 1;
    const bow = Math.min(48, dist * 0.13) * sign;
    const cx = (sx + tx) / 2 - uy * bow;
    const cy = (sy + ty) / 2 + ux * bow;

    arcs.push({
      key: `${arrow.seq}_${toSeat}`,
      d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}`,
      sx,
      sy,
      tx,
      ty,
    });
  });
  return arcs;
}

export const ActionArrowOverlay: React.FC<ActionArrowOverlayProps> = ({
  activeArrow,
  hasPending,
}) => {
  const [visible, setVisible] = useState(false);
  const [arcs, setArcs] = useState<ComputedArc[]>([]);

  useEffect(() => {
    if (!activeArrow || activeArrow.toSeats.length === 0) {
      setVisible(false);
      setArcs([]);
      return;
    }

    const update = () => setArcs(computeArcs(activeArrow));
    const raf = requestAnimationFrame(update);
    setVisible(true);
    window.addEventListener('resize', update);

    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    if (!hasPending) {
      fadeTimer = setTimeout(() => setVisible(false), 1350);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [activeArrow?.seq, hasPending]);

  if (!activeArrow || !visible || arcs.length === 0) return null;
  const color = KIND_COLOR[activeArrow.kind];
  const markerId = `sgs-arrow-${activeArrow.kind}`;

  return (
    <svg className="action-arrow-overlay" aria-hidden="true">
      <defs>
        <marker id={markerId} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M 0 1 L 9 5 L 0 9 z" fill={color} />
        </marker>
      </defs>
      {arcs.map((arc) => (
        <g key={arc.key}>
          <circle cx={arc.sx} cy={arc.sy} r="4.5" fill={color} opacity="0.85" />
          <path
            d={arc.d}
            pathLength={1}
            className="action-arrow-path"
            stroke={color}
            markerEnd={`url(#${markerId})`}
          />
          <circle cx={arc.tx} cy={arc.ty} r="9" stroke={color} className="action-arrow-halo" />
        </g>
      ))}
    </svg>
  );
};
