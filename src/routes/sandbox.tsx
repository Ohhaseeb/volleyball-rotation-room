import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, ModeLayout, toHighlights } from "@/components/film/parts";
import { basePositions, checkAlignment, getLineup, POSITION_CODE, rotationLabel } from "@/engine/rules";
import type { Player } from "@/engine/types";

export const Route = createFileRoute("/sandbox")({
  head: () => ({
    meta: [
      { title: "Sandbox — Film Room" },
      { name: "description", content: "Drag volleyball players anywhere and watch the overlap rule check live." },
      { property: "og:title", content: "Sandbox — Film Room" },
      { property: "og:description", content: "Live overlap rule checker." },
    ],
  }),
  component: Sandbox,
});

function Sandbox() {
  const [rotation, setRotation] = useState(0);
  const [serving, setServing] = useState(false);
  const [players, setPlayers] = useState<Player[]>(basePositions(0, false));
  const reset = (r: number, s: boolean) => { setRotation(r); setServing(s); setPlayers(basePositions(r, s)); };
  const res = checkAlignment(players, serving);
  const lineup = getLineup(rotation);
  const name = (p: 1 | 2 | 3 | 4 | 5 | 6) => `${lineup[p]} ${POSITION_CODE[p]}`;

  return (
    <div className="min-h-screen">
      <AppHeader mode="Sandbox" />
      <ModeLayout
        court={<Court players={players} serving={serving} onChange={setPlayers} highlights={toHighlights(res.violations)} />}
        panel={
          <>
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Rotation</p>
              <div className="grid grid-cols-6 gap-1">
                {[0, 1, 2, 3, 4, 5].map((k) => (
                  <Button key={k} variant={k === rotation ? "default" : "outline"} className="h-11" onClick={() => reset(k, serving)}>{k + 1}</Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{rotationLabel(rotation)}</p>
              <div className="grid grid-cols-3 gap-1">
                <Button variant={!serving ? "default" : "outline"} className="h-11" onClick={() => reset(rotation, false)}>Receiving</Button>
                <Button variant={serving ? "default" : "outline"} className="h-11" onClick={() => reset(rotation, true)}>Serving</Button>
                <Button variant="ghost" className="h-11" onClick={() => reset(rotation, serving)}>Reset</Button>
              </div>
            </div>
            <Feedback tone={res.legal ? "good" : "bad"} title={res.legal ? "Legal alignment" : `Overlap (${res.violations.length})`}>
              {res.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)}
            </Feedback>
            <div className="rounded-lg border border-border bg-card">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-muted-foreground"><th className="p-2">Pair</th><th className="p-2">Type</th><th className="p-2 text-right">Gap</th><th className="p-2 text-right">Status</th></tr></thead>
                <tbody>
                  {res.pairs.map((p) => (
                    <tr key={`${p.a}${p.b}`} className="border-t border-border">
                      <td className="p-2 font-medium">{name(p.a)} → {name(p.b)}</td>
                      <td className="p-2 text-muted-foreground">{p.kind === "lateral" ? "side" : "depth"}</td>
                      <td className="p-2 text-right tabular-nums">{p.gap.toFixed(2)} m</td>
                      <td className={`p-2 text-right font-semibold ${p.status === "ok" ? "text-success" : p.status === "overlap" ? "text-destructive" : "text-muted-foreground"}`}>
                        {p.status === "ok" ? "✓ ok" : p.status === "overlap" ? "✗ overlap" : "exempt (server)"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">Gap = how far the pair is in order. Zero or less is an overlap.</p>
          </>
        }
      />
    </div>
  );
}
