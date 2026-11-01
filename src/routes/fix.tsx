import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, FinishCard, LineupCard, ModeLayout, ServeBadge, toHighlights } from "@/components/film/parts";
import { buildFixSet } from "@/engine/items";
import { checkAlignment } from "@/engine/rules";
import type { AlignmentResult, Player, Violation } from "@/engine/types";

export const Route = createFileRoute("/fix")({
  head: () => ({
    meta: [
      { title: "Fix mode — Film Room" },
      { name: "description", content: "Move players to fix an illegal volleyball alignment." },
      { property: "og:title", content: "Fix mode — Film Room" },
      { property: "og:description", content: "Spot the overlap and fix it." },
    ],
  }),
  component: Fix,
});

function Fix() {
  const items = useMemo(() => buildFixSet(), []);
  const [idx, setIdx] = useState(0);
  const [players, setPlayers] = useState<Player[]>(items[0]!.players);
  const [result, setResult] = useState<AlignmentResult | null>(null);
  const [hint, setHint] = useState<Violation | null>(null);
  const [attempts, setAttempts] = useState(0);

  const load = (i: number) => {
    setIdx(i);
    if (i < items.length) setPlayers(items[i]!.players);
    setResult(null); setHint(null); setAttempts(0);
  };

  if (idx >= items.length)
    return (
      <div className="min-h-screen">
        <AppHeader mode="Fix" />
        <FinishCard title="All fixed!" body="You fixed all 12 alignments." onRestart={() => load(0)} />
      </div>
    );

  const item = items[idx]!;
  const solved = result?.legal ?? false;
  const shown = result && !result.legal ? toHighlights(result.violations) : hint ? toHighlights([hint]) : [];

  return (
    <div className="min-h-screen">
      <AppHeader mode="Fix" />
      <ModeLayout
        court={<Court players={players} serving={item.serving} onChange={solved ? undefined : (p) => { setPlayers(p); setResult(null); setHint(null); }} highlights={shown} />}
        panel={
          <>
            <div className="flex items-center justify-between">
              <ServeBadge serving={item.serving} />
              <span className="text-sm font-semibold">Item {idx + 1} of {items.length} · Attempts {attempts}</span>
            </div>
            <LineupCard rotation={item.rotation} />
            <p className="text-sm">This alignment is illegal. Drag players (or tap one, then tap a spot) to make it legal, then press Check.</p>
            {result && !result.legal && (
              <Feedback tone="bad" title="Still an overlap">
                {result.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)}
              </Feedback>
            )}
            {hint && !result && <Feedback tone="warn" title="Hint">Look at the two players circled in red.</Feedback>}
            {solved ? (
              <>
                <Feedback tone="good" title="Legal! You fixed it.">
                  <p>Every compared pair is in order{attempts > 1 ? ` (took ${attempts} tries)` : " on the first try"}.</p>
                </Feedback>
                <Button className="h-12 w-full text-base" onClick={() => load(idx + 1)}>Next</Button>
              </>
            ) : (
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <Button className="h-12 text-base" onClick={() => { setAttempts((a) => a + 1); setResult(checkAlignment(players, item.serving)); setHint(null); }}>Check alignment</Button>
                <Button variant="outline" className="h-12" onClick={() => { const r = checkAlignment(players, item.serving); setResult(null); setHint(r.violations[0] ?? null); }}>
                  <Lightbulb className="size-4" /> Hint
                </Button>
              </div>
            )}
          </>
        }
      />
    </div>
  );
}
