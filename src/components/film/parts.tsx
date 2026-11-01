import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { BookOpen, CheckCircle2, AlertTriangle, Info, XCircle } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { getLineup, PAIRS, POSITION_CODE, rotationLabel } from "@/engine/rules";
import type { Position, PairResult, Violation } from "@/engine/types";
import { COLORS } from "@/engine/config";
import type { Highlight } from "./Court";
import { pairDef } from "@/engine/rules";

export function toHighlights(list: Array<Pick<Violation | PairResult, "a" | "b">>): Highlight[] {
  return list.map((v) => {
    const d = pairDef(v.a, v.b);
    return { a: d.a, b: d.b, kind: d.kind, want: d.want };
  });
}

const MINI: Record<Position, [number, number]> = { 4: [20, 20], 3: [60, 20], 2: [100, 20], 5: [20, 70], 6: [60, 70], 1: [100, 70] };

function MiniCourt() {
  return (
    <svg viewBox="0 0 120 92" className="w-full max-w-xs mx-auto" aria-label="Six positions with the seven compared pairs">
      <rect x="2" y="6" width="116" height="84" rx="3" fill={COLORS.court} stroke={COLORS.courtLine} strokeWidth="1.5" />
      <rect x="0" y="0" width="120" height="6" rx="2" fill={COLORS.net} />
      <text x="60" y="4.6" textAnchor="middle" fontSize="4.5" fill="#fff" fontWeight="700">NET</text>
      {PAIRS.map((d) => {
        const [x1, y1] = MINI[d.a], [x2, y2] = MINI[d.b];
        return <line key={`${d.a}${d.b}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={d.kind === "lateral" ? "#b45309" : "#1d4ed8"} strokeWidth="2" strokeDasharray={d.kind === "depth" ? "4 3" : undefined} />;
      })}
      {(Object.keys(MINI) as unknown as Position[]).map((p) => (
        <g key={p} transform={`translate(${MINI[p][0]} ${MINI[p][1]})`}>
          <circle r="9" fill="#fff" stroke={COLORS.net} strokeWidth="1" />
          <text y="0" textAnchor="middle" fontSize="7" fontWeight="800">{p}</text>
          <text y="6" textAnchor="middle" fontSize="4.2">{POSITION_CODE[p]}</text>
        </g>
      ))}
    </svg>
  );
}

export function RuleCardButton() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="h-11 gap-1.5">
          <BookOpen className="size-4" /> Rule card
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
        <div className="mx-auto w-full max-w-md pb-4">
          <SheetHeader className="px-0">
            <SheetTitle className="font-display text-2xl uppercase">The overlap rule</SheetTitle>
            <SheetDescription>Neighbors must stay in order when the ball is served.</SheetDescription>
          </SheetHeader>
          <MiniCourt />
          <p className="mt-1 text-center text-xs text-muted-foreground">
            Solid lines: side-to-side order. Dashed lines: front-to-back order.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            <li>• <b>Only at the serve.</b> After the ball is hit, everyone can move anywhere.</li>
            <li>• <b>Only neighbors are compared.</b> Just the 7 lines above. Anything else is fine.</li>
            <li>• <b>The server is exempt.</b> When your team serves, the server can stand anywhere in the serving zone.</li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Each player counts as one dot at the center of their circle. A tie counts as an overlap.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AppHeader({ mode }: { mode?: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2">
        <Link to="/" className="flex items-baseline gap-2">
          <span className="font-display text-2xl font-bold uppercase tracking-wide text-foreground">Film Room</span>
          {mode && <span className="font-display text-base uppercase text-primary">{mode}</span>}
        </Link>
        <RuleCardButton />
      </div>
    </header>
  );
}

export function ModeLayout({ court, panel }: { court: ReactNode; panel: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-6xl gap-4 px-3 py-4 md:grid-cols-[minmax(0,1fr)_380px] md:px-4">
      <div className="mx-auto w-full max-w-[600px]">{court}</div>
      <div className="space-y-4">{panel}</div>
    </main>
  );
}

export function LineupCard({ rotation }: { rotation: number }) {
  const l = getLineup(rotation);
  const cell = (p: Position) => (
    <div key={p} className={`rounded-md border border-border px-1 py-1.5 text-center ${l[p] === "S" ? "bg-setter text-setter-foreground" : "bg-card"}`}>
      <div className="font-display text-lg font-bold leading-none">{l[p]}</div>
      <div className="text-[10px] uppercase opacity-75">{POSITION_CODE[p]} · {p}</div>
    </div>
  );
  return (
    <div className="rounded-lg border border-border bg-muted/50 p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold uppercase tracking-wide text-muted-foreground">Lineup</span>
        <span className="text-muted-foreground">{rotationLabel(rotation)}</span>
      </div>
      <div className="text-center text-[10px] uppercase tracking-widest text-muted-foreground">net</div>
      <div className="grid grid-cols-3 gap-1.5">{([4, 3, 2] as Position[]).map(cell)}</div>
      <div className="mt-1.5 grid grid-cols-3 gap-1.5">{([5, 6, 1] as Position[]).map(cell)}</div>
      <p className="mt-2 text-[11px] text-muted-foreground">Positions come from the lineup, not from where players stand.</p>
    </div>
  );
}

export function ServeBadge({ serving }: { serving: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${serving ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
      {serving ? "Serving" : "Receiving"}
    </span>
  );
}

export function Feedback({ tone, title, children }: { tone: "good" | "bad" | "info" | "warn"; title: string; children?: ReactNode }) {
  const Icon = tone === "good" ? CheckCircle2 : tone === "bad" ? XCircle : tone === "warn" ? AlertTriangle : Info;
  const cls =
    tone === "good" ? "border-success/40 bg-success/10" : tone === "bad" ? "border-destructive/40 bg-destructive/10" : tone === "warn" ? "border-primary/40 bg-primary/10" : "border-border bg-muted/50";
  const ic = tone === "good" ? "text-success" : tone === "bad" ? "text-destructive" : tone === "warn" ? "text-primary" : "text-muted-foreground";
  return (
    <div className={`rounded-lg border p-3 ${cls}`} role="status">
      <div className="flex items-start gap-2">
        <Icon className={`mt-0.5 size-5 shrink-0 ${ic}`} />
        <div className="space-y-1 text-sm">
          <p className="font-semibold">{title}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

export function FinishCard({ title, body, onRestart }: { title: string; body: string; onRestart: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-12 text-center">
      <h1 className="font-display text-5xl font-bold uppercase">{title}</h1>
      <p className="mt-3 text-muted-foreground">{body}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Button className="h-11" onClick={onRestart}>Go again</Button>
        <Button asChild variant="outline" className="h-11"><Link to="/">Home</Link></Button>
      </div>
    </main>
  );
}
