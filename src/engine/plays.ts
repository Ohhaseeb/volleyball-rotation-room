// Plays: animated set plays run out of serve receive. Pure data + math (no React).
// Each player has their own track so approaches can start at different times.
// The receive alignment at the serve is checked by checkAlignment (see tests and the page).
import { checkAlignment, checkCoachingGoals, getLineup, POSITIONS } from "./rules";
import type { AlignmentResult, Player, Position } from "./types";

import type { Spot } from "./film";

export type TrackPoint = { t: number; at: Spot };
export type BallPoint = { t: number; at: Spot; /** 0 = at hand height, 1 = top of the arc */ h: number };
export type PlayRoute = {
  position: Position;
  from: Spot;
  to: Spot;
  label: string;
  /** Seconds the arrow is on screen. */
  show: [number, number];
  color: "primary" | "secondary" | "setter";
};
export type PlayPhase = { from: number; to: number; title: string; text: string };

export type Play = {
  id: string;
  name: string;
  summary: string;
  rotation: number;
  /** Opponent serve contact. The receive alignment is judged here. */
  serveAt: number;
  duration: number;
  tracks: Record<Position, TrackPoint[]>;
  ball: BallPoint[];
  routes: PlayRoute[];
  phases: PlayPhase[];
  /** The two approach routes that must cross (tested). */
  crossing: [Position, Position];
};

const ease = (u: number) => u * u * (3 - 2 * u);

function trackAt(track: TrackPoint[], t: number): Spot {
  if (t <= track[0]!.t) return track[0]!.at;
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i]!, b = track[i + 1]!;
    if (t <= b.t) {
      const u = b.t > a.t ? ease((t - a.t) / (b.t - a.t)) : 1;
      return [a.at[0] + (b.at[0] - a.at[0]) * u, a.at[1] + (b.at[1] - a.at[1]) * u];
    }
  }
  return track[track.length - 1]!.at;
}

export function playersAt(play: Play, t: number): Player[] {
  const lineup = getLineup(play.rotation);
  return POSITIONS.map((p) => {
    const [x, y] = trackAt(play.tracks[p], t);
    return { role: lineup[p], position: p, x, y };
  });
}

/** Ball position and arc height (0..1), or null when it isn't in play. Linear, like a real ball. */
export function playBallAt(play: Play, t: number): { x: number; y: number; h: number } | null {
  const b = play.ball;
  if (t < b[0]!.t || t > b[b.length - 1]!.t) return null;
  for (let i = 0; i < b.length - 1; i++) {
    const p = b[i]!, q = b[i + 1]!;
    if (t <= q.t) {
      const u = q.t > p.t ? (t - p.t) / (q.t - p.t) : 1;
      return { x: p.at[0] + (q.at[0] - p.at[0]) * u, y: p.at[1] + (q.at[1] - p.at[1]) * u, h: p.h + (q.h - p.h) * u };
    }
  }
  return null;
}

export function phaseAt(play: Play, t: number): number {
  const i = play.phases.findIndex((ph) => t >= ph.from && t < ph.to);
  return i === -1 ? play.phases.length - 1 : i;
}

export function receiveAlignment(play: Play): { players: Player[]; result: AlignmentResult; goals: ReturnType<typeof checkCoachingGoals> } {
  const players = playersAt(play, play.serveAt);
  return { players, result: checkAlignment(players, false), goals: checkCoachingGoals(players) };
}

// ---------------------------------------------------------------------------
// The X play, rotation 2 (setter in center back) receiving.
// Lineup: OH2 left front, OPP center front, MB1 right front, MB2 left back,
// S center back, OH1 right back.
// ---------------------------------------------------------------------------

export const X_PLAY: Play = {
  id: "x-play",
  name: "X play",
  summary:
    "A crossing combo. The middle runs a quick set in front of the setter while the outside hitter cuts behind them. Their approach paths cross like an X, and the blocker who jumps with the middle is out of position for the outside.",
  rotation: 1,
  serveAt: 0.6,
  duration: 4.8,
  tracks: {
    // S: hidden in center back, releases to the target at the serve
    6: [{ t: 0, at: [5.0, 3.4] }, { t: 0.6, at: [5.0, 3.4] }, { t: 2.1, at: [6.0, 0.7] }, { t: 3.6, at: [6.0, 0.7] }, { t: 4.6, at: [5.8, 1.6] }],
    // OH1: passes, then covers
    1: [{ t: 0, at: [7.4, 5.6] }, { t: 0.6, at: [7.4, 5.6] }, { t: 1.5, at: [7.3, 5.3] }, { t: 2.8, at: [7.0, 5.8] }, { t: 4.2, at: [5.9, 3.8] }],
    // MB1: drops off the net to the middle, then runs the quick (31)
    2: [{ t: 0, at: [7.6, 1.0] }, { t: 0.6, at: [7.6, 1.0] }, { t: 1.9, at: [6.0, 3.2] }, { t: 2.3, at: [6.0, 3.2] }, { t: 3.0, at: [3.9, 0.7] }, { t: 4.4, at: [4.0, 1.4] }],
    // OPP: switches to the right side and fakes an approach
    3: [{ t: 0, at: [4.6, 1.0] }, { t: 0.6, at: [4.6, 1.0] }, { t: 2.0, at: [8.2, 3.0] }, { t: 3.3, at: [8.0, 2.2] }, { t: 4.4, at: [7.4, 1.6] }],
    // OH2: passes from left front, opens wide, then cuts behind MB1 (the X)
    4: [{ t: 0, at: [1.6, 5.0] }, { t: 0.6, at: [1.6, 5.0] }, { t: 2.0, at: [0.9, 3.8] }, { t: 2.5, at: [0.9, 3.8] }, { t: 3.5, at: [5.0, 0.9] }, { t: 4.4, at: [4.6, 1.7] }],
    // MB2: passes from left back, then covers behind OH2
    5: [{ t: 0, at: [1.4, 6.4] }, { t: 0.6, at: [1.4, 6.4] }, { t: 2.2, at: [2.0, 6.2] }, { t: 3.6, at: [3.6, 3.4] }, { t: 4.4, at: [3.8, 3.6] }],
  },
  ball: [
    { t: 0.6, at: [6.5, -1.0], h: 0.6 }, // opponent serve crosses the net
    { t: 1.5, at: [7.2, 5.1], h: 0 }, // OH1 passes
    { t: 2.0, at: [6.6, 2.8], h: 0.9 },
    { t: 2.5, at: [6.0, 0.5], h: 0.1 }, // setter's hands
    { t: 3.0, at: [5.5, 0.55], h: 0.6 },
    { t: 3.5, at: [5.0, 0.6], h: 0.2 }, // OH2 contact
    { t: 3.9, at: [2.8, -1.0], h: 0 }, // kill
  ],
  routes: [
    { position: 6, from: [5.0, 3.4], to: [6.0, 0.7], label: "S release", show: [0.6, 2.4], color: "setter" },
    { position: 2, from: [6.0, 3.2], to: [3.9, 0.7], label: "MB1 quick (31)", show: [2.1, 4.8], color: "secondary" },
    { position: 4, from: [0.9, 3.8], to: [5.0, 0.9], label: "OH2 X cut", show: [2.1, 4.8], color: "primary" },
  ],
  phases: [
    { from: 0, to: 0.6, title: "Serve receive", text: "Everyone is in their receive spots. The setter is hidden in center back with three passers deep." },
    { from: 0.6, to: 1.5, title: "Pass", text: "The serve comes to OH1, who passes to the target. The setter releases the moment the ball is served." },
    { from: 1.5, to: 2.4, title: "Transition", text: "Hitters get ready: MB1 drops off the net to the middle, OPP slides to the right side, and OH2 opens up wide on the left." },
    { from: 2.4, to: 3.05, title: "The quick", text: "MB1 runs a quick (a \"31\") in front of the setter. The other team's middle blocker has to jump with them." },
    { from: 3.05, to: 3.6, title: "The X", text: "OH2 cuts behind MB1. Their paths cross like an X, and the setter sets OH2 in the gap the blocker just left." },
    { from: 3.6, to: 4.8, title: "Attack and cover", text: "OH2 attacks. The back row moves in behind the hitter in case the ball is blocked." },
  ],
  crossing: [2, 4],
};

export const PLAYS: Play[] = [X_PLAY];
