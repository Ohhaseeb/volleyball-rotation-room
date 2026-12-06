import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward, Turtle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, FinishCard, LineupCard, ModeLayout, ServeBadge, toHighlights } from "@/components/film/parts";
import { ballAt, captionAt, FILM_CLIPS, frameAt, gradeClip } from "@/engine/film";
import { COLORS, COURT_SIZE, FILM_BALL_RADIUS, FILM_SERVE_SNAP, FILM_SLOW_SPEED } from "@/engine/config";
import type { Position } from "@/engine/types";

export const Route = createFileRoute("/film")({
  head: () => ({
    meta: [
      { title: "Film Room — Watch the play, make the call" },
      { name: "description", content: "Watch short replays of volleyball rotations, freeze at the serve, and call legal or overlap." },
      { property: "og:title", content: "Film Room — Watch the play, make the call" },
      { property: "og:description", content: "The overlap rule only applies at the serve. Watch the replay and make the call." },
    ],
  }),
  component: FilmRoom,
});

type Call = { answer: "legal" | "illegal"; picks: Position[]; correct: boolean };

function FilmRoom() {
  const [idx, setIdx] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const [picking, setPicking] = useState(false);
  const [picks, setPicks] = useState<Position[]>([]);
  const [call, setCall] = useState<Call | null>(null);
  const [score, setScore] = useState({ right: 0, done: 0 });

  const clip = FILM_CLIPS[idx];
  // Before the call, playback stops at serve contact. After it, the rest of the clip unlocks.
  const limit = clip ? (call ? clip.duration : clip.serveAt) : 0;
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * (slow ? FILM_SLOW_SPEED : 1);
      last = now;
      const next = Math.min(limit, tRef.current + dt);
      tRef.current = next;
      setT(next);
      if (next >= limit) setPlaying(false);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, slow, limit]);

  const restartAll = () => {
    setIdx(0); setT(0); setPlaying(false); setCall(null); setPicks([]); setPicking(false); setScore({ right: 0, done: 0 });
  };

  if (!clip)
    return (
      <div className="min-h-screen">
        <AppHeader mode="Replays" />
        <FinishCard
          title="That's a wrap!"
          body={`You made the right call on ${score.right} of ${score.done} clips. Remember: only the moment of serve counts.`}
          onRestart={restartAll}
        />
      </div>
    );

  const res = gradeClip(clip);
  const players = frameAt(clip, t);
  const atServe = Math.abs(t - clip.serveAt) < FILM_SERVE_SNAP;
  const ended = t >= clip.duration - FILM_SERVE_SNAP;
  const ball = ballAt(clip, t);
  const caption = t > clip.serveAt ? captionAt(clip, t) : null;
  const roleAt = (p: Position) => players.find((x) => x.position === p)!.role;

  const grade = (answer: "legal" | "illegal", chosen: Position[]) => {
    const correct =
      answer === "legal"
        ? res.legal
        : !res.legal && res.violations.some((v) => chosen.includes(v.a) && chosen.includes(v.b));
    setCall({ answer, picks: chosen, correct });
    setPicking(false);
    setScore((s) => ({ right: s.right + (correct ? 1 : 0), done: s.done + 1 }));
  };

  const onTap = (p: Position) => {
    const next = picks.includes(p) ? picks.filter((x) => x !== p) : [...picks, p].slice(-2);
    setPicks(next);
    if (next.length === 2) grade("illegal", next);
  };

  const seek = (v: number) => { setPlaying(false); setT(Math.min(limit, Math.max(0, v))); };
  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (t >= limit) {
      if (!call) return;
      setT(clip.serveAt); // replay the after-serve part
    }
    setPlaying(true);
  };
  const nextClip = () => {
    setIdx(idx + 1); setT(0); setPlaying(false); setCall(null); setPicks([]); setPicking(false);
  };

  const pct = (v: number) => `${(v / clip.duration) * 100}%`;

  const overlay = (
    <>
      {atServe && !call && (
        <rect x={0} y={0} width={COURT_SIZE} height={COURT_SIZE} fill="none" stroke={COLORS.selected} strokeWidth={0.14} strokeDasharray="0.4 0.25" />
      )}
      {ball && <circle cx={ball.x} cy={ball.y} r={FILM_BALL_RADIUS} fill={COLORS.ball} stroke={COLORS.net} strokeWidth={0.05} />}
    </>
  );

  return (
    <div className="min-h-screen">
      <AppHeader mode="Replays" />
      <ModeLayout
        court={
          <div className="space-y-3">
            <Court
              players={players}
              serving={clip.serving}
              onTokenTap={picking ? onTap : undefined}
              marked={picking || call ? (call?.picks ?? picks) : []}
              highlights={call && atServe ? toHighlights(res.violations) : []}
              overlay={overlay}
              label={`Replay of rotation ${clip.rotation + 1}, ${clip.serving ? "serving" : "receiving"}`}
            />
            {/* Transport controls */}
            <div className="rounded-lg border border-border bg-card p-3">
              <div className="relative">
                <input
                  type="range"
                  min={0}
                  max={clip.duration}
                  step={0.01}
                  value={t}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="w-full accent-primary"
                  aria-label="Replay timeline"
                  disabled={picking}
                />
                {!call && (
                  <div
                    className="pointer-events-none absolute top-1/2 h-2 -translate-y-1/2 rounded-r bg-muted-foreground/25"
                    style={{ left: pct(clip.serveAt), right: 0 }}
                    title="Locked until you make the call"
                  />
                )}
                <div className="pointer-events-none absolute -top-1 h-5 w-0.5 bg-destructive" style={{ left: pct(clip.serveAt) }} />
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{t.toFixed(1)} s</span>
                <span className="font-semibold text-destructive">Serve at {clip.serveAt.toFixed(1)} s</span>
                <span>{clip.duration.toFixed(1)} s</span>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-2">
                <Button className="h-11" onClick={togglePlay} disabled={picking || (!call && t >= limit)} aria-label={playing ? "Pause" : "Play"}>
                  {playing ? <Pause className="size-5" /> : <Play className="size-5" />}
                </Button>
                <Button variant={slow ? "default" : "outline"} className="h-11 gap-1" onClick={() => setSlow(!slow)} aria-pressed={slow}>
                  <Turtle className="size-4" /> {FILM_SLOW_SPEED}×
                </Button>
                <Button variant="outline" className="h-11 gap-1" onClick={() => seek(0)} disabled={picking}>
                  <RotateCcw className="size-4" /> Start
                </Button>
                <Button variant="outline" className="h-11 gap-1" onClick={() => seek(clip.serveAt)} disabled={picking}>
                  <SkipForward className="size-4" /> Serve
                </Button>
              </div>
            </div>
          </div>
        }
        panel={
          <>
            <div className="flex items-center justify-between">
              <ServeBadge serving={clip.serving} />
              <span className="text-sm font-semibold">
                Clip {idx + 1} of {FILM_CLIPS.length} · Score {score.right} / {score.done}
              </span>
            </div>
            <h2 className="font-display text-3xl font-bold uppercase leading-tight">
              {call ? clip.title : `Clip ${idx + 1}`}
              {call && <span className="ml-2 align-middle text-sm font-semibold normal-case text-primary">{clip.tag}</span>}
            </h2>
            <LineupCard rotation={clip.rotation} />

            {!call && !atServe && (
              <Feedback tone="info" title={t === 0 ? "Watch the replay" : "Keep watching"}>
                <p>{clip.setup}</p>
                <p>The replay freezes at the serve. Then you make the call.</p>
              </Feedback>
            )}

            {!call && atServe && !picking && (
              <>
                <Feedback tone="warn" title="Frozen at serve contact. You're the ref.">
                  <p>Is this alignment legal at the moment of serve?</p>
                </Feedback>
                <div className="grid grid-cols-2 gap-2">
                  <Button className="h-12 text-base" onClick={() => grade("legal", [])}>Legal</Button>
                  <Button variant="destructive" className="h-12 text-base" onClick={() => { setPicking(true); setPicks([]); }}>Overlap</Button>
                </div>
              </>
            )}

            {picking && (
              <Feedback tone="info" title="Tap the two players who overlap">
                <p>{picks.length === 0 ? "Pick the first one." : `Picked ${roleAt(picks[0]!)}. Now pick the second.`}</p>
                <Button variant="link" className="h-auto p-0" onClick={() => { setPicking(false); setPicks([]); }}>Cancel</Button>
              </Feedback>
            )}

            {call && (
              <>
                <Feedback tone={call.correct ? "good" : "bad"} title={call.correct ? "Good call!" : "Not quite."}>
                  {call.answer === "illegal" && !res.legal && !call.correct && (
                    <p>Right that it's an overlap, but check which two players are out of order.</p>
                  )}
                  {res.legal ? (
                    <p>Legal at the serve. Every compared pair was in order at the moment of contact.</p>
                  ) : (
                    res.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)
                  )}
                </Feedback>

                {caption && !ended && (
                  <div className="rounded-lg border border-border bg-muted/60 p-3 text-sm" aria-live="polite">
                    <span className="mr-1 font-semibold uppercase tracking-wide text-primary">After the serve:</span>
                    {caption}
                  </div>
                )}

                {ended ? (
                  <>
                    <Feedback tone="info" title="Takeaway">
                      <p>{clip.takeaway}</p>
                    </Feedback>
                    <div className="grid grid-cols-2 gap-2">
                      <Button variant="outline" className="h-12 text-base" onClick={() => { setT(clip.serveAt); setPlaying(true); }}>
                        Watch again
                      </Button>
                      <Button className="h-12 text-base" onClick={nextClip}>
                        {idx === FILM_CLIPS.length - 1 ? "Finish" : "Next clip"}
                      </Button>
                    </div>
                  </>
                ) : (
                  !playing && (
                    <Button className="h-12 w-full gap-2 text-base" onClick={togglePlay}>
                      <Play className="size-5" /> {t <= clip.serveAt + FILM_SERVE_SNAP ? "Play what happens next" : "Keep playing"}
                    </Button>
                  )
                )}
              </>
            )}
          </>
        }
      />
    </div>
  );
}
