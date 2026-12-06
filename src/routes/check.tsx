import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Check, ClipboardCopy, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, LineupCard, ModeLayout, ServeBadge } from "@/components/film/parts";
import {
  buildCheck, cleanPlayerCode, formFor, resultsSummary, scoreCheck, SKILL_LABEL,
  type CheckKind, type CheckResponse,
} from "@/engine/check";
import { checkAlignment } from "@/engine/rules";
import { CHECK_MASTERY_CONCEPT, CHECK_MASTERY_TOTAL, RESULTS_FORM_URL } from "@/engine/config";
import type { Position } from "@/engine/types";

export const Route = createFileRoute("/check")({
  head: () => ({
    meta: [
      { title: "Skills Check — Film Room" },
      { name: "description", content: "A 12-question check of the volleyball overlap rule, taken before and after practice." },
      { property: "og:title", content: "Skills Check — Film Room" },
      { property: "og:description", content: "12 questions, about 5 minutes. See if you're ready for match day." },
    ],
  }),
  component: SkillsCheck,
});

type Phase = "intro" | "question" | "results";

function SkillsCheck() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [kind, setKind] = useState<CheckKind>("pre");
  const [player, setPlayer] = useState("");
  const [idx, setIdx] = useState(0);
  const [responses, setResponses] = useState<Array<CheckResponse | undefined>>([]);
  const [picking, setPicking] = useState(false);
  const [picks, setPicks] = useState<Position[]>([]);
  const [startedAt, setStartedAt] = useState(0);
  const [finishedAt, setFinishedAt] = useState<Date | null>(null);
  const [copied, setCopied] = useState<"no" | "copied" | "manual">("no");
  const textRef = useRef<HTMLTextAreaElement>(null);

  const form = formFor(kind);
  const items = useMemo(() => buildCheck(form), [form]);

  const start = () => {
    setIdx(0); setResponses([]); setPicking(false); setPicks([]); setCopied("no");
    setStartedAt(Date.now()); setFinishedAt(null); setPhase("question");
  };

  const answer = (r: CheckResponse) => {
    const next = [...responses];
    next[idx] = r;
    setResponses(next);
    setPicking(false);
    setPicks([]);
    if (idx + 1 >= items.length) {
      setFinishedAt(new Date());
      setPhase("results");
    } else setIdx(idx + 1);
  };

  // ---------------------------------------------------------------- intro
  if (phase === "intro") {
    const code = cleanPlayerCode(player);
    return (
      <div className="min-h-screen">
        <AppHeader mode="Skills Check" />
        <main className="mx-auto max-w-xl space-y-5 px-4 py-8">
          <h1 className="font-display text-4xl font-bold uppercase leading-none">Skills check</h1>
          <p className="text-muted-foreground">
            12 questions, about 5 minutes. There are no hints and no answers until the end, so just do your best.
            You'll get a short results summary to copy into your team's form.
          </p>

          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-semibold">Which check is this?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["pre", "post"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  aria-pressed={kind === k}
                  className={`rounded-lg border p-3 text-left transition ${kind === k ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
                >
                  <div className="font-display text-lg font-bold uppercase">{k === "pre" ? "Before practice" : "After practice"}</div>
                  <div className="text-xs text-muted-foreground">{k === "pre" ? "Day 1, before any drills" : "After a week of drills"}</div>
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="player-code">Player code from your coach</Label>
            <Input
              id="player-code"
              value={player}
              onChange={(e) => setPlayer(cleanPlayerCode(e.target.value))}
              placeholder="e.g. T7-04"
              autoComplete="off"
              className="h-11 text-base uppercase"
            />
            <p className="text-xs text-muted-foreground">
              Use the same code both times. Don't use your name. Reviewers: any code works, like TEST1.
            </p>
          </div>

          <Button className="h-12 w-full text-base" disabled={!code} onClick={start}>
            Start the check
          </Button>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------- results
  if (phase === "results" && finishedAt) {
    const score = scoreCheck(items, responses);
    const seconds = (finishedAt.getTime() - startedAt) / 1000;
    const text = resultsSummary({ kind, form, player: cleanPlayerCode(player), score, seconds, items, finishedAt });
    const copy = async () => {
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        // Clipboard API blocked (permissions, older browsers): fall back to selecting the text.
        textRef.current?.focus();
        textRef.current?.select();
        try {
          ok = document.execCommand("copy");
        } catch {
          ok = false;
        }
      }
      setCopied(ok ? "copied" : "manual");
    };

    return (
      <div className="min-h-screen">
        <AppHeader mode="Skills Check" />
        <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
          <h1 className="font-display text-4xl font-bold uppercase leading-none">
            {score.total} / {score.max}
          </h1>
          <Feedback tone={score.mastery ? "good" : "warn"} title={score.mastery ? "Match ready!" : "Not quite match ready yet"}>
            <p>
              Spot the overlap: {score.alignment}/{score.alignmentMax}. Timing & rules: {score.concept}/{score.conceptMax}.
            </p>
            <p className="text-xs text-muted-foreground">
              Match ready means {CHECK_MASTERY_TOTAL}/{score.max} or better, including at least {CHECK_MASTERY_CONCEPT}/{score.conceptMax} on timing & rules.
            </p>
          </Feedback>

          <section className="space-y-2 rounded-lg border border-border bg-card p-4">
            <h2 className="font-display text-2xl font-bold uppercase">Send your results</h2>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              <li>Tap <b>Copy results</b>.</li>
              <li>{RESULTS_FORM_URL ? "Open the results form and paste them in." : "Paste them into the form your coach shared."}</li>
            </ol>
            <textarea
              ref={textRef}
              readOnly
              value={text}
              rows={10}
              className="w-full rounded-md border border-border bg-muted/40 p-2 font-mono text-xs"
              aria-label="Your results"
              onFocus={(e) => e.currentTarget.select()}
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <Button className="h-12 gap-2 text-base" onClick={copy}>
                {copied === "copied" ? <Check className="size-5" /> : <ClipboardCopy className="size-5" />}
                {copied === "copied" ? "Copied!" : "Copy results"}
              </Button>
              {RESULTS_FORM_URL && (
                <Button asChild variant="outline" className="h-12 gap-2 text-base">
                  <a href={RESULTS_FORM_URL} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-5" /> Open results form
                  </a>
                </Button>
              )}
            </div>
            {copied === "manual" && (
              <Feedback tone="warn" title="Couldn't copy automatically">
                <p>The text above is selected. Press Ctrl+C (Cmd+C on a Mac), or on a phone, long-press it and choose Copy.</p>
              </Feedback>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-2xl font-bold uppercase">Review your answers</h2>
            <ol className="space-y-2">
              {items.map((it, i) => {
                const ok = score.perItem[i];
                let detail: string;
                if (it.kind === "concept") detail = `Answer: ${it.question.options[it.question.answer]}`;
                else {
                  const res = checkAlignment(it.scenario.players, it.scenario.serving);
                  detail = res.legal ? "This one was legal. Every compared pair was in order." : res.violations[0]!.message;
                }
                return (
                  <li key={it.id} className="flex gap-3 rounded-lg border border-border bg-card p-3 text-sm">
                    <span className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full ${ok ? "bg-success text-white" : "bg-destructive text-white"}`}>
                      {ok ? <Check className="size-4" /> : <X className="size-4" />}
                    </span>
                    <div>
                      <p className="font-semibold">
                        {i + 1}. {SKILL_LABEL[it.skill]}
                        <span className="sr-only">{ok ? " (correct)" : " (incorrect)"}</span>
                      </p>
                      {!ok && <p className="text-muted-foreground">{detail}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-11" onClick={() => setPhase("intro")}>Back to start</Button>
            <Button asChild variant="outline" className="h-11"><Link to="/">Home</Link></Button>
          </div>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------- questions
  const item = items[idx]!;
  const progress = (
    <div className="space-y-1">
      <div className="flex justify-between text-sm font-semibold">
        <span>Question {idx + 1} of {items.length}</span>
        <span className="text-muted-foreground">No hints until the end</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted">
        <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(idx / items.length) * 100}%` }} />
      </div>
    </div>
  );

  if (item.kind === "concept") {
    return (
      <div className="min-h-screen">
        <AppHeader mode="Skills Check" />
        <main className="mx-auto max-w-xl space-y-5 px-4 py-8">
          {progress}
          <p className="text-lg font-semibold leading-snug">{item.question.prompt}</p>
          <div className="space-y-2">
            {item.question.options.map((opt, i) => (
              <Button
                key={opt}
                variant="outline"
                className="h-auto min-h-12 w-full justify-start whitespace-normal py-3 text-left text-base"
                onClick={() => answer({ kind: "concept", choice: i })}
              >
                {opt}
              </Button>
            ))}
          </div>
        </main>
      </div>
    );
  }

  const roleAt = (p: Position) => item.scenario.players.find((x) => x.position === p)!.role;
  const onTap = (p: Position) => {
    const next = picks.includes(p) ? picks.filter((x) => x !== p) : [...picks, p].slice(-2);
    setPicks(next);
    if (next.length === 2) answer({ kind: "judge", answer: "illegal", picks: next });
  };

  return (
    <div className="min-h-screen">
      <AppHeader mode="Skills Check" />
      <ModeLayout
        court={
          <Court
            players={item.scenario.players}
            serving={item.scenario.serving}
            onTokenTap={picking ? onTap : undefined}
            marked={picks}
            label="Alignment at the moment of serve"
          />
        }
        panel={
          <>
            {progress}
            <ServeBadge serving={item.scenario.serving} />
            <LineupCard rotation={item.scenario.rotation} />
            {!picking ? (
              <>
                <p className="text-sm">This is the alignment at the moment of serve. Is it legal?</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button className="h-12 text-base" onClick={() => answer({ kind: "judge", answer: "legal", picks: [] })}>Legal</Button>
                  <Button variant="destructive" className="h-12 text-base" onClick={() => setPicking(true)}>Overlap</Button>
                </div>
              </>
            ) : (
              <Feedback tone="info" title="Tap the two players who overlap">
                <p>{picks.length === 0 ? "Pick the first one." : `Picked ${roleAt(picks[0]!)}. Now pick the second.`}</p>
                <Button variant="link" className="h-auto p-0" onClick={() => { setPicking(false); setPicks([]); }}>Cancel</Button>
              </Feedback>
            )}
          </>
        }
      />
    </div>
  );
}
