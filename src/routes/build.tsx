import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Court, clampPlayer, clientToCourt } from "@/components/film/Court";
import { AppHeader, Feedback, FinishCard, LineupCard, ModeLayout, toHighlights } from "@/components/film/parts";
import { checkAlignment, checkCoachingGoals, getLineup, POSITION_CODE, POSITIONS } from "@/engine/rules";
import { MIN_PASSERS } from "@/engine/config";
import type { Player, Position } from "@/engine/types";

export const Route = createFileRoute("/build")({
  head: () => ({
    meta: [
      { title: "Build mode — Film Room" },
      { name: "description", content: "Place all six players in a legal serve receive formation." },
      { property: "og:title", content: "Build mode — Film Room" },
      { property: "og:description", content: "Build a legal serve receive in every rotation." },
    ],
  }),
  component: Build,
});

const benchFor = (k: number): Player[] => {
  const l = getLineup(k);
  return POSITIONS.map((p) => ({ role: l[p], position: p, x: 0, y: 0 }));
};

type Result = ReturnType<typeof checkAlignment> & ReturnType<typeof checkCoachingGoals>;

function Build() {
  const [rotation, setRotation] = useState(0);
  const [all, setAll] = useState<Player[]>(benchFor(0));
  const [placed, setPlaced] = useState<Set<Position>>(new Set());
  const [benchSel, setBenchSel] = useState<Position | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [ghost, setGhost] = useState<{ pos: Position; x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ pos: Position; sx: number; sy: number; moved: boolean } | null>(null);

  const place = (pos: Position, x: number, y: number) => {
    setAll((ps) => ps.map((p) => (p.position === pos ? { ...p, ...clampPlayer(p, false, x, y) } : p)));
    setPlaced((s) => new Set(s).add(pos));
    setBenchSel(null);
    setResult(null);
  };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true;
      if (d.moved) setGhost({ pos: d.pos, x: e.clientX, y: e.clientY });
    };
    const up = (e: PointerEvent) => {
      const d = dragRef.current;
      dragRef.current = null;
      setGhost(null);
      if (!d) return;
      if (!d.moved) { setBenchSel((s) => (s === d.pos ? null : d.pos)); return; }
      const svg = svgRef.current;
      if (!svg) return;
      const r = svg.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        const c = clientToCourt(svg, e.clientX, e.clientY);
        place(d.pos, c.x, c.y);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, []);

  const start = (k: number) => { setRotation(k); setAll(benchFor(k)); setPlaced(new Set()); setResult(null); setBenchSel(null); };

  if (rotation >= 6)
    return (
      <div className="min-h-screen">
        <AppHeader mode="Build" />
        <FinishCard title="All 6 rotations!" body="You built a legal serve receive that hides the setter in every rotation." onRestart={() => start(0)} />
      </div>
    );

  const onCourt = all.filter((p) => placed.has(p.position));
  const bench = all.filter((p) => !placed.has(p.position));
  const allPlaced = bench.length === 0;
  const passed = !!result && result.legal && result.setterHidden && result.passers >= MIN_PASSERS;

  const check = () => {
    const r = checkAlignment(all, false);
    setResult({ ...r, ...checkCoachingGoals(all) });
  };

  const goal = (ok: boolean, label: string) => (
    <li className="flex items-center gap-2">
      {ok ? <Check className="size-5 text-success" /> : <X className="size-5 text-destructive" />}
      <span className={ok ? "" : "text-muted-foreground"}>{label}</span>
    </li>
  );

  return (
    <div className="min-h-screen">
      <AppHeader mode="Build" />
      <ModeLayout
        court={
          <div className="space-y-2">
            <Court
              svgRef={svgRef}
              players={onCourt}
              serving={false}
              onChange={passed ? undefined : (ps) => { setAll((prev) => prev.map((p) => ps.find((q) => q.position === p.position) ?? p)); setResult(null); }}
              onBackgroundTap={(x, y) => benchSel && place(benchSel, x, y)}
              highlights={result && !result.legal ? toHighlights(result.violations) : []}
            />
            <div className="rounded-lg border border-dashed border-border bg-muted/50 p-2">
              <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Bench {bench.length ? "· drag or tap a player, then tap the court" : "· everyone's on the court"}</p>
              <div className="flex min-h-12 flex-wrap gap-2 touch-none">
                {bench.map((p) => (
                  <button
                    key={p.position}
                    onPointerDown={(e) => { e.preventDefault(); dragRef.current = { pos: p.position, sx: e.clientX, sy: e.clientY, moved: false }; }}
                    className={`flex size-12 flex-col items-center justify-center rounded-full border-2 text-sm font-bold leading-none ${p.role === "S" ? "bg-setter text-setter-foreground" : "bg-card"} ${benchSel === p.position ? "border-primary ring-2 ring-primary" : "border-foreground"}`}
                    aria-label={`${p.role}, ${POSITION_CODE[p.position]}`}
                  >
                    {p.role}<span className="text-[9px] font-semibold opacity-80">{POSITION_CODE[p.position]}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        }
        panel={
          <>
            <div>
              <p className="font-display text-2xl font-bold uppercase">Rotation {rotation + 1} of 6</p>
              <div className="mt-1 flex gap-1.5" aria-hidden>
                {[0, 1, 2, 3, 4, 5].map((k) => <span key={k} className={`size-3 rounded-full ${k <= rotation ? "bg-primary" : "border border-border bg-card"}`} />)}
              </div>
            </div>
            <LineupCard rotation={rotation} />
            <p className="text-sm">Drag your teammates into a serve receive formation that hides the setter (S), then press Check.</p>
            {result && (
              <>
                <ul className="space-y-1 text-sm">
                  {goal(result.legal, "Legal alignment")}
                  {goal(result.setterHidden, "Setter hidden (within 4 m of the net)")}
                  {goal(result.passers >= MIN_PASSERS, "Three passers ready (5 m or deeper)")}
                </ul>
                {!result.legal ? (
                  <Feedback tone="bad" title="Fix the overlap first">
                    {result.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)}
                  </Feedback>
                ) : !result.setterHidden ? (
                  <Feedback tone="warn" title="Legal! Now hide the setter.">
                    <p>Move S up within 4 m of the net so they can run to set, while keeping every neighbor in order.</p>
                  </Feedback>
                ) : result.passers < MIN_PASSERS ? (
                  <Feedback tone="warn" title={`Legal! But only ${result.passers} passer${result.passers === 1 ? "" : "s"} ready.`}>
                    <p>Get at least three non-setters 5 m or deeper so they can pass the serve.</p>
                  </Feedback>
                ) : (
                  <Feedback tone="good" title="Perfect serve receive!">
                    <p>Legal, setter hidden, and three passers ready. After the serve, everyone can move.</p>
                  </Feedback>
                )}
              </>
            )}
            {passed ? (
              <Button className="h-12 w-full text-base" onClick={() => start(rotation + 1)}>{rotation === 5 ? "Finish" : "Next rotation"}</Button>
            ) : (
              <Button className="h-12 w-full text-base" disabled={!allPlaced} onClick={check}>
                {allPlaced ? "Check alignment" : `Place ${bench.length} more`}
              </Button>
            )}
          </>
        }
      />
      {ghost && (() => {
        const p = all.find((q) => q.position === ghost.pos)!;
        return (
          <div className={`pointer-events-none fixed z-50 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-foreground text-sm font-bold shadow-lg ${p.role === "S" ? "bg-setter text-setter-foreground" : "bg-card"}`} style={{ left: ghost.x, top: ghost.y }}>
            {p.role}
          </div>
        );
      })()}
    </div>
  );
}
