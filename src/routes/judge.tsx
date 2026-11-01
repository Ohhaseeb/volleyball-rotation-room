import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, FinishCard, LineupCard, ModeLayout, ServeBadge, toHighlights } from "@/components/film/parts";
import { buildJudgeSet } from "@/engine/items";
import { checkAlignment } from "@/engine/rules";
import { CLOSE_CALL_MAX } from "@/engine/config";
import type { Position } from "@/engine/types";

export const Route = createFileRoute("/judge")({
  head: () => ({
    meta: [
      { title: "Judge mode — Film Room" },
      { name: "description", content: "Decide if each volleyball alignment is legal or an overlap." },
      { property: "og:title", content: "Judge mode — Film Room" },
      { property: "og:description", content: "Call it: legal or overlap?" },
    ],
  }),
  component: Judge,
});

type Phase = "choose" | "pick" | "done";

function Judge() {
  const items = useMemo(() => buildJudgeSet(), []);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("choose");
  const [answer, setAnswer] = useState<"legal" | "illegal" | null>(null);
  const [picks, setPicks] = useState<Position[]>([]);
  const [score, setScore] = useState({ right: 0, done: 0 });
  const [correct, setCorrect] = useState(false);

  if (idx >= items.length)
    return (
      <div className="min-h-screen">
        <AppHeader mode="Judge" />
        <FinishCard title="Nice work!" body={`You got ${score.right} of ${score.done} right.`} onRestart={() => { setIdx(0); setScore({ right: 0, done: 0 }); setPhase("choose"); }} />
      </div>
    );

  const item = items[idx]!;
  const res = checkAlignment(item.players, item.serving);
  const roleAt = (p: Position) => item.players.find((x) => x.position === p)!.role;

  const grade = (ans: "legal" | "illegal", chosen: Position[]) => {
    let ok: boolean;
    if (ans === "legal") ok = res.legal;
    else {
      const v = res.violations[0];
      ok = !res.legal && !!v && chosen.includes(v.a) && chosen.includes(v.b);
    }
    setCorrect(ok);
    setScore((s) => ({ right: s.right + (ok ? 1 : 0), done: s.done + 1 }));
    setPhase("done");
  };

  const onTap = (p: Position) => {
    if (phase !== "pick") return;
    const next = picks.includes(p) ? picks.filter((x) => x !== p) : [...picks, p].slice(-2);
    setPicks(next);
    if (next.length === 2) grade("illegal", next);
  };

  const next = () => { setIdx(idx + 1); setPhase("choose"); setPicks([]); setAnswer(null); };

  const closest = res.pairs.filter((p) => p.status === "ok").sort((a, b) => a.gap - b.gap)[0];
  const exemptOverlap = res.pairs.some((p) => p.status === "exempt" && p.gap <= 0);

  return (
    <div className="min-h-screen">
      <AppHeader mode="Judge" />
      <ModeLayout
        court={<Court players={item.players} serving={item.serving} onTokenTap={phase === "pick" ? onTap : undefined} marked={picks} highlights={phase === "done" ? toHighlights(res.violations) : []} />}
        panel={
          <>
            <div className="flex items-center justify-between">
              <ServeBadge serving={item.serving} />
              <span className="text-sm font-semibold">Item {idx + 1} of {items.length} · Score {score.right} / {score.done}</span>
            </div>
            <LineupCard rotation={item.rotation} />
            {phase === "choose" && (
              <>
                <p className="text-sm">Is this alignment legal at the moment of serve?</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button className="h-12 text-base" onClick={() => { setAnswer("legal"); grade("legal", []); }}>Legal</Button>
                  <Button variant="destructive" className="h-12 text-base" onClick={() => { setAnswer("illegal"); setPhase("pick"); }}>Illegal</Button>
                </div>
              </>
            )}
            {phase === "pick" && (
              <Feedback tone="info" title="Tap the two players who overlap">
                <p>{picks.length === 0 ? "Pick the first one." : `Picked ${roleAt(picks[0]!)}. Now pick the second.`}</p>
              </Feedback>
            )}
            {phase === "done" && (
              <>
                <Feedback tone={correct ? "good" : "bad"} title={correct ? "Correct!" : "Not quite."}>
                  {answer === "illegal" && !res.legal && !correct && <p>Good eye that it's illegal, but check which two players overlap.</p>}
                  {res.legal ? (
                    <>
                      <p>This alignment is legal. Every compared pair is in order.</p>
                      {closest && closest.gap < CLOSE_CALL_MAX && (
                        <p>Closest call: {roleAt(closest.a)} and {roleAt(closest.b)} were {closest.gap.toFixed(1)} m apart, still legal.</p>
                      )}
                      {exemptOverlap && <p>Tricky one! The server looks out of order, but the server is exempt.</p>}
                    </>
                  ) : (
                    res.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)
                  )}
                </Feedback>
                <Button className="h-12 w-full text-base" onClick={next}>Next</Button>
              </>
            )}
          </>
        }
      />
    </div>
  );
}
