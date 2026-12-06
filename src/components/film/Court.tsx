import { useRef, useState, type ReactNode, type RefObject } from "react";
import { COLORS, COURT_SIZE, ATTACK_LINE_Y, SERVE_ZONE_DEPTH, TOKEN_RADIUS, HIT_RADIUS } from "@/engine/config";
import { POSITION_CODE } from "@/engine/rules";
import type { Player, Position } from "@/engine/types";

export type Highlight = { a: Position; b: Position; kind: "lateral" | "depth"; want: "left" | "right" | "net" };

const VB = { x: -0.6, y: -1.2, w: COURT_SIZE + 1.2, h: COURT_SIZE + SERVE_ZONE_DEPTH + 1.4 };

export function clampPlayer(p: Player, serving: boolean, x: number, y: number) {
  const r = TOKEN_RADIUS;
  const cx = Math.min(COURT_SIZE - r, Math.max(r, x));
  if (serving && p.position === 1) {
    return { x: cx, y: Math.min(COURT_SIZE + SERVE_ZONE_DEPTH - r, Math.max(COURT_SIZE + r, y)) };
  }
  return { x: cx, y: Math.min(COURT_SIZE - r, Math.max(r, y)) };
}

export function clientToCourt(svg: SVGSVGElement, cx: number, cy: number) {
  const pt = svg.createSVGPoint();
  pt.x = cx;
  pt.y = cy;
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const p = pt.matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

type Props = {
  players: Player[];
  serving: boolean;
  onChange?: ((players: Player[]) => void) | undefined;
  onTokenTap?: ((pos: Position) => void) | undefined;
  onBackgroundTap?: ((x: number, y: number) => unknown) | undefined;
  marked?: Position[];
  highlights?: Highlight[];
  svgRef?: RefObject<SVGSVGElement | null>;
  label?: string;
  /** Extra SVG drawn on top of the players (court coordinates), e.g. the ball in Film Room. */
  overlay?: ReactNode;
};

export function Court({
  players, serving, onChange, onTokenTap, onBackgroundTap, marked = [], highlights = [], svgRef, label, overlay,
}: Props) {
  const localRef = useRef<SVGSVGElement | null>(null);
  const ref = svgRef ?? localRef;
  const [selected, setSelected] = useState<Position | null>(null);
  const drag = useRef<{ pos: Position; sx: number; sy: number; moved: boolean } | null>(null);
  const editable = !!onChange && !onTokenTap;

  const byPos = new Map(players.map((p) => [p.position, p]));
  const flagged = new Set(highlights.flatMap((h) => [h.a, h.b]));

  const moveTo = (pos: Position, x: number, y: number) => {
    if (!onChange) return;
    onChange(players.map((p) => (p.position === pos ? { ...p, ...clampPlayer(p, serving, x, y) } : p)));
  };

  const onTokenDown = (e: React.PointerEvent, pos: Position) => {
    e.stopPropagation();
    ref.current?.setPointerCapture(e.pointerId);
    drag.current = { pos, sx: e.clientX, sy: e.clientY, moved: false };
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !editable || !ref.current) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 6) return;
    d.moved = true;
    const c = clientToCourt(ref.current, e.clientX, e.clientY);
    moveTo(d.pos, c.x, c.y);
  };

  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d) {
      if (!d.moved) {
        if (onTokenTap) onTokenTap(d.pos);
        else if (editable) setSelected((s) => (s === d.pos ? null : d.pos));
      } else setSelected(null);
      return;
    }
    if (!ref.current) return;
    const c = clientToCourt(ref.current, e.clientX, e.clientY);
    if (editable && selected) {
      moveTo(selected, c.x, c.y);
      setSelected(null);
    } else onBackgroundTap?.(c.x, c.y);
  };

  return (
    <svg
      ref={ref}
      viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
      className="block w-full select-none touch-none"
      role="img"
      aria-label={label ?? "Volleyball half court"}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => (drag.current = null)}
    >
      <defs>
        <marker id="arrowhead" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill={COLORS.overlap} />
        </marker>
      </defs>
      {/* serving zone */}
      <rect x={0} y={COURT_SIZE} width={COURT_SIZE} height={SERVE_ZONE_DEPTH} fill={COLORS.serveZone} opacity={0.7} />
      <text x={COURT_SIZE / 2} y={COURT_SIZE + SERVE_ZONE_DEPTH - 0.2} textAnchor="middle" fontSize={0.32} fill={COLORS.net} opacity={0.55} fontWeight={600}>
        SERVING ZONE
      </text>
      {/* court */}
      <rect x={0} y={0} width={COURT_SIZE} height={COURT_SIZE} fill={COLORS.court} stroke={COLORS.courtLine} strokeWidth={0.1} />
      <line x1={0} x2={COURT_SIZE} y1={ATTACK_LINE_Y} y2={ATTACK_LINE_Y} stroke={COLORS.courtLine} strokeWidth={0.08} />
      <text x={COURT_SIZE - 0.1} y={ATTACK_LINE_Y - 0.12} textAnchor="end" fontSize={0.26} fill={COLORS.net} opacity={0.45}>attack line</text>
      <text x={COURT_SIZE - 0.1} y={COURT_SIZE - 0.12} textAnchor="end" fontSize={0.26} fill={COLORS.net} opacity={0.45}>end line</text>
      {/* net */}
      <rect x={-0.3} y={-0.55} width={COURT_SIZE + 0.6} height={0.45} rx={0.08} fill={COLORS.net} />
      <text x={COURT_SIZE / 2} y={-0.22} textAnchor="middle" fontSize={0.3} fill={COLORS.courtLine} fontWeight={700} letterSpacing={0.15}>NET</text>

      {/* violation connectors */}
      {highlights.map((h) => {
        const a = byPos.get(h.a), b = byPos.get(h.b);
        if (!a || !b) return null;
        const [dx, dy] = h.want === "left" ? [-1, 0] : h.want === "right" ? [1, 0] : [0, -1];
        const sx = a.x + dx * (TOKEN_RADIUS + 0.1), sy = a.y + dy * (TOKEN_RADIUS + 0.1);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        return (
          <g key={`${h.a}-${h.b}`} pointerEvents="none">
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={COLORS.overlap} strokeWidth={0.08} strokeDasharray="0.25 0.18" />
            <line x1={sx} y1={sy} x2={sx + dx * 1.1} y2={sy + dy * 1.1} stroke={COLORS.overlap} strokeWidth={0.12} markerEnd="url(#arrowhead)" />
            <g transform={`translate(${mx} ${my})`}>
              <rect x={-0.85} y={-0.22} width={1.7} height={0.44} rx={0.22} fill={COLORS.overlap} />
              <text y={0.1} textAnchor="middle" fontSize={0.27} fill="#fff" fontWeight={700}>⚠ OVERLAP</text>
            </g>
          </g>
        );
      })}

      {/* players */}
      {players.map((p) => {
        const isSetter = p.role === "S";
        const isSel = selected === p.position || marked.includes(p.position);
        const isFlag = flagged.has(p.position);
        return (
          <g
            key={p.position}
            transform={`translate(${p.x} ${p.y})`}
            onPointerDown={(e) => (editable || onTokenTap) && onTokenDown(e, p.position)}
            style={{ cursor: editable ? "grab" : onTokenTap ? "pointer" : "default" }}
            role={onTokenTap || editable ? "button" : undefined}
            aria-label={`${p.role}, ${POSITION_CODE[p.position]}`}
          >
            <circle r={HIT_RADIUS} fill="transparent" />
            {isFlag && <circle r={TOKEN_RADIUS + 0.16} fill="none" stroke={COLORS.overlap} strokeWidth={0.12} />}
            {isSel && <circle r={TOKEN_RADIUS + 0.16} fill="none" stroke={COLORS.selected} strokeWidth={0.12} strokeDasharray={isFlag ? "0.2 0.15" : undefined} />}
            <circle r={TOKEN_RADIUS} fill={isSetter ? COLORS.setter : COLORS.token} stroke={COLORS.tokenStroke} strokeWidth={0.05} />
            <text y={0.02} textAnchor="middle" fontSize={0.34} fontWeight={800} fill={isSetter ? COLORS.setterText : COLORS.tokenText}>{p.role}</text>
            <text y={0.3} textAnchor="middle" fontSize={0.2} fontWeight={600} fill={isSetter ? COLORS.setterText : COLORS.tokenText} opacity={0.8}>{POSITION_CODE[p.position]}</text>
          </g>
        );
      })}
      {overlay && <g pointerEvents="none">{overlay}</g>}
    </svg>
  );
}
