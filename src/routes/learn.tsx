import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, ModeLayout, toHighlights } from "@/components/film/parts";
import { LESSON_STEPS } from "@/engine/lessons";
import { checkAlignment } from "@/engine/rules";

export const Route = createFileRoute("/learn")({
  head: () => ({
    meta: [
      { title: "Learn the overlap rule — Film Room" },
      { name: "description", content: "A quick walk-through of the six spots and the seven overlap checks in volleyball." },
      { property: "og:title", content: "Learn the overlap rule — Film Room" },
      { property: "og:description", content: "Six spots, seven checks, one rule. Learn it in two minutes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Learn,
});

function Learn() {
  const [i, setI] = useState(0);
  const step = LESSON_STEPS[i]!;
  const res = checkAlignment(step.players, step.serving);
  const last = i === LESSON_STEPS.length - 1;
  const highlights = step.showVerdict ? toHighlights(res.violations) : toHighlights(step.focus);

  return (
    <div className="min-h-screen">
      <AppHeader mode="Learn" />
      <ModeLayout
        court={<Court players={step.players} serving={step.serving} highlights={highlights} />}
        panel={
          <>
            <div className="flex gap-1" aria-label={`Step ${i + 1} of ${LESSON_STEPS.length}`}>
              {LESSON_STEPS.map((s, n) => (
                <span key={s.id} className={`h-1.5 flex-1 rounded-full ${n <= i ? "bg-primary" : "bg-muted"}`} />
              ))}
            </div>
            <h2 className="font-display text-3xl font-bold uppercase leading-tight">{step.title}</h2>
            {step.body.map((t) => <p key={t} className="text-sm">{t}</p>)}
            {step.showVerdict && (
              <Feedback tone={res.legal ? "good" : "bad"} title={res.legal ? "Legal" : "Overlap!"}>
                {res.legal ? <p>All checks pass.</p> : res.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)}
              </Feedback>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-12 text-base" disabled={i === 0} onClick={() => setI(i - 1)}>Back</Button>
              {last ? (
                <Button asChild className="h-12 text-base"><Link to="/judge">Start Judge</Link></Button>
              ) : (
                <Button className="h-12 text-base" onClick={() => setI(i + 1)}>Next</Button>
              )}
            </div>
          </>
        }
      />
    </div>
  );
}
