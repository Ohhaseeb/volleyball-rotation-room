import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Pause, Play as PlayIcon, RotateCcw, Turtle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Court } from "@/components/film/Court";
import { AppHeader, Feedback, LineupCard, ModeLayout, ServeBadge, toHighlights } from "@/components/film/parts";
import { phaseAt, playBallAt, playersAt, PLAYS, receiveAlignment, type PlayRoute } from "@/engine/plays";
import { COLORS, FILM_BALL_RADIUS, FILM_SLOW_SPEED, MIN_PASSERS, PLAY_BALL_ARC_SCALE, PLAY_ROUTE_WIDTH } from "@/engine/config";

export const Route = createFileRoute("/plays")({
  head: () => ({
    meta: [
      { title: "Plays — Film Room" },
      { name: "description", content: "Watch how a volleyball set play like the X is run out of serve receive." },
      { property: "og:title", content: "Plays — Film Room" },
      { property: "og:description", content: "Pass, set, attack: see the X play step by step." },
    ],
  }),
  component: Plays,
});

const ROUTE_COLOR: Record<PlayRoute["color"], string> = {
  primary: COLORS.routePrimary,
  secondary: COLORS.routeSecondary,
  setter: COLORS.routeSetter,
};

function Plays() {
  const play = PLAYS[0]!;
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [slow, setSlow] = useState(false);
  const tRef = useRef(t);
  tRef.current = t;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const next = Math.min(play.duration, tRef.current + ((now - last) / 1000) * (slow ? FILM_SLOW_SPEED : 1));
      last = now;
      tRef.current = next;
      setT(next);
      if (next >= play.duration) setPlaying(false);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, slow, play.duration]);

  const players = playersAt(play, t);
  const ball = playBallAt(play, t);
  const phaseIdx = phaseAt(play, t);
  const phase = play.phases[phaseIdx]!;
  const receive = receiveAlignment(play);
  const beforeServe = t < play.serveAt;

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    if (t >= play.duration) setT(0);
    setPlaying(true);
  };
  const seek = (v: number) => { setPlaying(false); setT(v); };

  const overlay = (
    <>
      <defs>
        {Object.entries(ROUTE_COLOR).map(([k, c]) => (
          <marker key={k} id={`route-${k}`} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill={c} />
          </marker>
        ))}
      </defs>
      {play.routes
        .filter((r) => t >= r.show[0] && t <= r.show[1])
        .map((r) => {
          const c = ROUTE_COLOR[r.color];
          return (
            <g key={r.label}>
              <line
                x1={r.from[0]} y1={r.from[1]} x2={r.to[0]} y2={r.to[1]}
                stroke={c} strokeWidth={PLAY_ROUTE_WIDTH} strokeDasharray="0.3 0.15" markerEnd={`url(#route-${r.color})`} opacity={0.9}
              />
              <text
                x={r.from[0]} y={r.from[1] + 0.85} textAnchor="middle" fontSize={0.3} fontWeight={800} fill={c}
                stroke="#fff" strokeWidth={0.08} paintOrder="stroke"
              >
                {r.label}
              </text>
            </g>
          );
        })}
      {ball && (
        <circle cx={ball.x} cy={ball.y} r={FILM_BALL_RADIUS * (1 + PLAY_BALL_ARC_SCALE * ball.h)} fill={COLORS.ball} stroke={COLORS.net} strokeWidth={0.05} />
      )}
    </>
  );

  return (
    <div className="min-h-screen">
      <AppHeader mode="Plays" />
      <ModeLayout
        court={
          <div className="space-y-3">
            <Court
              players={players}
              serving={false}
              highlights={beforeServe ? toHighlights(receive.result.violations) : []}
              overlay={overlay}
              label={`${play.name}, ${phase.title}`}
            />
            <div className="rounded-lg border border-border bg-card p-3">
              <input
                type="range" min={0} max={play.duration} step={0.01} value={t}
                onChange={(e) => seek(Number(e.target.value))}
                className="w-full accent-primary" aria-label="Play timeline"
              />
              <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                <span>{t.toFixed(1)} s</span>
                <span className="font-semibold text-foreground">{phase.title}</span>
                <span>{play.duration.toFixed(1)} s</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <Button className="h-11" onClick={togglePlay} aria-label={playing ? "Pause" : "Play"}>
                  {playing ? <Pause className="size-5" /> : <PlayIcon className="size-5" />}
                </Button>
                <Button variant={slow ? "default" : "outline"} className="h-11 gap-1" onClick={() => setSlow(!slow)} aria-pressed={slow}>
                  <Turtle className="size-4" /> {FILM_SLOW_SPEED}×
                </Button>
                <Button variant="outline" className="h-11 gap-1" onClick={() => seek(0)}>
                  <RotateCcw className="size-4" /> Start
                </Button>
              </div>
            </div>
          </div>
        }
        panel={
          <>
            <div className="flex items-center justify-between">
              <ServeBadge serving={false} />
              <span className="text-sm text-muted-foreground">More plays coming soon</span>
            </div>
            <div>
              <h2 className="font-display text-3xl font-bold uppercase leading-tight">{play.name}</h2>
              <p className="mt-1 text-sm">{play.summary}</p>
            </div>

            <ol className="space-y-1.5" aria-label="Steps of the play">
              {play.phases.map((ph, i) => {
                const active = i === phaseIdx;
                const done = i < phaseIdx;
                return (
                  <li key={ph.title}>
                    <button
                      type="button"
                      onClick={() => seek(ph.from)}
                      className={`w-full rounded-lg border p-2.5 text-left transition ${active ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
                      aria-current={active ? "step" : undefined}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active || done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                          {i + 1}
                        </span>
                        <span className="font-display text-lg font-bold uppercase leading-none">{ph.title}</span>
                      </div>
                      {active && <p className="mt-1.5 text-sm">{ph.text}</p>}
                    </button>
                  </li>
                );
              })}
            </ol>

            {phaseIdx === 0 && (
              <Feedback tone={receive.result.legal ? "good" : "bad"} title={receive.result.legal ? "Legal at the serve" : "Overlap at the serve"}>
                {receive.result.legal ? (
                  <p>
                    Every compared pair is in order. Setter hidden: {receive.goals.setterHidden ? "yes" : "no"}. Passers deep: {receive.goals.passers} (need {MIN_PASSERS}).
                    The play can only start once the ball is served.
                  </p>
                ) : (
                  receive.result.violations.map((v) => <p key={`${v.a}${v.b}`}>{v.message}</p>)
                )}
              </Feedback>
            )}

            <LineupCard rotation={play.rotation} />
          </>
        }
      />
    </div>
  );
}
