// Film Room replays: short animated clips that freeze at the moment of serve.
// Pure data + math (no React). Legality is always decided by checkAlignment on the
// frame at serve contact, so the tests cover exactly what the player is graded on.
import {
  FILM_BALL_FLIGHT,
  FILM_BALL_TARGET_RECEIVE,
  FILM_HUDDLE_CENTER,
  FILM_HUDDLE_RADIUS,
  FILM_NET_BALL_Y,
} from "./config";
import { checkAlignment, getLineup, POSITIONS } from "./rules";
import type { AlignmentResult, Player, Position } from "./types";

export type Spot = readonly [number, number];
export type Spots = Record<Position, Spot>;
export type FilmKeyframe = { t: number; spots: Partial<Spots> };
export type FilmCaption = { from: number; to: number; text: string };

export type FilmClip = {
  id: string;
  title: string;
  /** Revealed after the call, e.g. "Trick: late arrival". */
  tag: string;
  rotation: number;
  serving: boolean;
  /** Shown before playing. Says what's happening without giving the answer away. */
  setup: string;
  /** Seconds from the start of the clip to serve contact. */
  serveAt: number;
  duration: number;
  /** Keyframes after the huddle. Missing positions hold their last spot. */
  keyframes: FilmKeyframe[];
  /** Shown while the post-serve part plays. */
  captions: FilmCaption[];
  takeaway: string;
  /** What checkAlignment must say at the serve (enforced by tests). */
  expectLegal: boolean;
  expectViolations: Array<{ a: Position; b: Position }>;
};

/** Every clip starts with the team breaking from a huddle near mid-court. */
export function huddleSpots(): Spots {
  const out = {} as Record<Position, Spot>;
  POSITIONS.forEach((p, i) => {
    const ang = (i / POSITIONS.length) * Math.PI * 2 - Math.PI / 2;
    out[p] = [
      FILM_HUDDLE_CENTER.x + Math.cos(ang) * FILM_HUDDLE_RADIUS,
      FILM_HUDDLE_CENTER.y + Math.sin(ang) * FILM_HUDDLE_RADIUS,
    ];
  });
  return out;
}

/** Full keyframes (huddle at t = 0, every position filled in), sorted by time. */
export function resolveKeyframes(clip: FilmClip): Array<{ t: number; spots: Spots }> {
  const start = huddleSpots();
  return [{ t: 0, spots: start }, ...fillKeyframes(start, clip.keyframes)];
}

const ease = (u: number) => u * u * (3 - 2 * u);

/** Fill in every position at every keyframe (missing ones hold their last spot). */
export function fillKeyframes(start: Spots, keyframes: FilmKeyframe[]): Array<{ t: number; spots: Spots }> {
  let cur = start;
  const out: Array<{ t: number; spots: Spots }> = [];
  for (const k of [...keyframes].sort((a, b) => a.t - b.t)) {
    cur = { ...cur, ...k.spots } as Spots;
    out.push({ t: k.t, spots: cur });
  }
  return out;
}

/** Players at time t, eased between full keyframes. Shared by Film Room and Plays. */
export function playersAtTime(frames: Array<{ t: number; spots: Spots }>, rotation: number, t: number): Player[] {
  const first = frames[0]!;
  const last = frames[frames.length - 1]!;
  const time = Math.min(last.t, Math.max(first.t, t));
  let i = 0;
  while (i < frames.length - 1 && frames[i + 1]!.t <= time) i++;
  const a = frames[i]!;
  const b = frames[i + 1] ?? a;
  const u = b.t > a.t ? ease((time - a.t) / (b.t - a.t)) : 0;
  const lineup = getLineup(rotation);
  return POSITIONS.map((p) => {
    const [ax, ay] = a.spots[p];
    const [bx, by] = b.spots[p];
    return { role: lineup[p], position: p, x: ax + (bx - ax) * u, y: ay + (by - ay) * u };
  });
}

/** Player positions at time t (seconds). */
export function frameAt(clip: FilmClip, t: number): Player[] {
  const frames = resolveKeyframes(clip);
  return playersAtTime(frames, clip.rotation, Math.min(clip.duration, Math.max(0, t)));
}

export function serveFrame(clip: FilmClip): Player[] {
  return frameAt(clip, clip.serveAt);
}

export function gradeClip(clip: FilmClip): AlignmentResult {
  return checkAlignment(serveFrame(clip), clip.serving);
}

/** The ball, if it is on screen at time t. */
export function ballAt(clip: FilmClip, t: number): { x: number; y: number } | null {
  const u = (t - clip.serveAt) / FILM_BALL_FLIGHT;
  if (clip.serving) {
    const server = frameAt(clip, Math.min(t, clip.serveAt)).find((p) => p.position === 1)!;
    const sx = server.x + 0.35, sy = server.y - 0.35;
    if (u < 0) return t > clip.serveAt - 1.2 ? { x: sx, y: sy } : null;
    if (u > 1) return null;
    return { x: sx + (4.5 - sx) * u, y: sy + (FILM_NET_BALL_Y - sy) * u };
  }
  if (u < 0 || u > 1) return null;
  const x0 = 6.5;
  return {
    x: x0 + (FILM_BALL_TARGET_RECEIVE.x - x0) * u,
    y: FILM_NET_BALL_Y + (FILM_BALL_TARGET_RECEIVE.y - FILM_NET_BALL_Y) * u,
  };
}

export function captionAt(clip: FilmClip, t: number): string | null {
  return clip.captions.find((c) => t >= c.from && t < c.to)?.text ?? null;
}

// ---------------------------------------------------------------------------
// The clips. Spots are [x, y] in meters (x: 0 = left sideline, y: 0 = net).
// ---------------------------------------------------------------------------

export const FILM_CLIPS: FilmClip[] = [
  {
    id: "textbook-receive",
    title: "Textbook receive",
    tag: "Warm-up",
    rotation: 0,
    serving: false,
    setup: "The other team is serving. Your team breaks from the huddle into serve receive. Watch where everyone is when the ball is hit.",
    serveAt: 3,
    duration: 5.4,
    keyframes: [
      { t: 1.6, spots: { 4: [1.4, 1.0], 3: [4.5, 1.0], 2: [6.6, 3.2], 1: [8.1, 3.8], 5: [2.2, 6.2], 6: [4.6, 6.8] } },
      { t: 3, spots: {} },
      { t: 4.4, spots: { 1: [6.0, 0.8], 2: [8.3, 2.8], 4: [0.9, 2.8], 3: [4.2, 2.6], 5: [2.0, 6.4], 6: [4.6, 7.0] } },
    ],
    captions: [
      { from: 3, to: 4.4, text: "Ball's in the air. The setter sprints from right back to the net." },
      { from: 4.4, to: 99, text: "Everyone is now at their real job: setter at the net, hitters out wide." },
    ],
    takeaway: "You can hide the setter deep in right back, as long as right front stays a step closer to the net.",
    expectLegal: true,
    expectViolations: [],
  },
  {
    id: "late-arrival",
    title: "Late arrival",
    tag: "Trick: late arrival",
    rotation: 1,
    serving: false,
    setup: "Serve receive again. Someone is slow to get to their spot. Make your call based on where they are at the serve.",
    serveAt: 3,
    duration: 5.4,
    keyframes: [
      { t: 1.4, spots: { 4: [5.6, 1.6], 3: [4.4, 1.0], 2: [7.4, 1.0], 5: [1.6, 6.0], 6: [4.3, 4.2], 1: [7.4, 6.2] } },
      { t: 2.4, spots: { 4: [5.5, 1.5] } },
      { t: 2.95, spots: { 4: [1.8, 1.4] } },
      { t: 3, spots: {} },
      { t: 4.4, spots: { 6: [6.0, 0.8], 4: [0.9, 2.9], 3: [8.2, 2.9], 2: [4.3, 2.5], 5: [1.8, 6.4], 1: [6.0, 6.8] } },
    ],
    captions: [
      { from: 3, to: 4.4, text: "OH2 dashed back to the left just before contact. In time!" },
      { from: 4.4, to: 99, text: "Now the setter runs up from center back and the hitters spread out." },
    ],
    takeaway: "Only the moment of contact counts. A player can be out of order during the walk-on and still be legal.",
    expectLegal: true,
    expectViolations: [],
  },
  {
    id: "early-leaver",
    title: "Early leaver",
    tag: "Trick: early leaver",
    rotation: 2,
    serving: false,
    setup: "Serve receive with the setter in left back. The setter is in a hurry to get to the net.",
    serveAt: 3,
    duration: 5.4,
    keyframes: [
      { t: 1.6, spots: { 4: [1.4, 1.0], 3: [4.0, 2.6], 2: [7.6, 1.0], 5: [2.4, 3.6], 6: [4.6, 6.6], 1: [7.6, 6.4] } },
      { t: 2.5, spots: { 5: [2.6, 3.6] } },
      { t: 3, spots: { 5: [5.0, 3.3] } },
      { t: 4.4, spots: { 5: [6.0, 0.8], 4: [0.9, 2.8], 3: [4.2, 2.4], 2: [8.2, 2.8], 6: [3.0, 6.8], 1: [7.2, 6.6] } },
    ],
    captions: [
      { from: 3, to: 4.4, text: "The setter took off at the whistle instead of at contact. Half a second too early." },
      { from: 4.4, to: 99, text: "From here on it's fine to run anywhere. The problem was the timing." },
    ],
    takeaway: "Wait for the serve before you leave. Left back has to stay left of center back until contact.",
    expectLegal: false,
    expectViolations: [{ a: 5, b: 6 }],
  },
  {
    id: "wild-switch",
    title: "Wild switch",
    tag: "Trick: wild switch",
    rotation: 3,
    serving: true,
    setup: "Your team is serving this time. Watch the setup, then watch what happens after the serve.",
    serveAt: 3,
    duration: 5.8,
    keyframes: [
      { t: 1.6, spots: { 4: [3.3, 0.8], 3: [4.6, 1.2], 2: [7.6, 1.6], 5: [1.6, 6.0], 6: [4.5, 6.5], 1: [7.0, 9.75] } },
      { t: 3, spots: {} },
      { t: 4.2, spots: { 4: [6.2, 0.9], 3: [4.0, 1.0], 2: [1.2, 1.6], 1: [7.6, 7.4] } },
      { t: 5.2, spots: { 1: [7.6, 6.4], 5: [1.6, 6.6], 6: [4.5, 7.4] } },
    ],
    captions: [
      { from: 3, to: 4.2, text: "Setter, middle, and outside all swap sides. It looks wild..." },
      { from: 4.2, to: 99, text: "...but the serve already happened, so it's totally legal." },
    ],
    takeaway: "Switching after the serve is normal. Teams line up legally, then run to their real spots.",
    expectLegal: true,
    expectViolations: [],
  },
  {
    id: "server-exempt",
    title: "Server on the far side",
    tag: "Trick: server exempt",
    rotation: 4,
    serving: true,
    setup: "Your team is serving. The server picks an unusual spot. Does that cause an overlap?",
    serveAt: 3,
    duration: 5.4,
    keyframes: [
      { t: 1.6, spots: { 4: [1.5, 1.4], 3: [4.3, 0.9], 2: [7.5, 1.4], 5: [1.8, 6.4], 6: [4.6, 6.6], 1: [7.5, 9.75] } },
      { t: 2.8, spots: { 1: [1.0, 9.75] } },
      { t: 3, spots: {} },
      { t: 4.4, spots: { 1: [7.5, 6.5], 3: [6.0, 0.8], 2: [4.2, 1.2], 6: [4.6, 7.0] } },
    ],
    captions: [
      { from: 3, to: 4.4, text: "The server walked all the way to the left side of the serving zone. That's allowed." },
      { from: 4.4, to: 99, text: "After contact the server runs in to play right back." },
    ],
    takeaway: "The server is exempt. When your team serves, ignore the two checks that involve right back.",
    expectLegal: true,
    expectViolations: [],
  },
  {
    id: "creeping-passer",
    title: "Creeping passer",
    tag: "Overlap: depth",
    rotation: 5,
    serving: false,
    setup: "Serve receive. One of the passers is worried about a short serve.",
    serveAt: 3,
    duration: 5.4,
    keyframes: [
      { t: 1.6, spots: { 4: [1.5, 1.0], 3: [4.2, 5.2], 2: [7.2, 0.9], 5: [1.8, 6.0], 6: [4.6, 6.8], 1: [7.6, 6.2] } },
      { t: 2.4, spots: { 6: [4.6, 6.6] } },
      { t: 3, spots: { 6: [4.6, 5.0] } },
      { t: 4.4, spots: { 2: [6.0, 0.8], 3: [1.0, 2.9], 4: [4.2, 2.4], 6: [4.6, 6.8], 5: [1.8, 6.6], 1: [7.4, 6.6] } },
    ],
    captions: [
      { from: 3, to: 4.4, text: "OH2 crept up from center back and ended up in front of OH1." },
      { from: 4.4, to: 99, text: "Center back has to stay deeper than center front until the ball is hit." },
    ],
    takeaway: "Front-to-back partners: center front must be closer to the net than center back at the serve.",
    expectLegal: false,
    expectViolations: [{ a: 3, b: 6 }],
  },
  {
    id: "hairline",
    title: "Hair's width",
    tag: "Close call",
    rotation: 0,
    serving: true,
    setup: "Your team is serving and the front row is squeezed toward the middle. Look closely.",
    serveAt: 3,
    duration: 5.6,
    keyframes: [
      { t: 1.6, spots: { 4: [3.9, 1.2], 3: [4.2, 0.9], 2: [7.4, 1.4], 5: [1.6, 6.2], 6: [4.5, 6.6], 1: [8.0, 9.75] } },
      { t: 3, spots: {} },
      { t: 4.6, spots: { 1: [6.0, 0.8], 4: [8.2, 2.9], 2: [0.9, 2.9], 3: [4.3, 1.0], 6: [7.4, 6.6], 5: [3.0, 7.2] } },
    ],
    captions: [
      { from: 3, to: 4.6, text: "OPP was only 0.3 m left of MB1. Close, but still in order." },
      { from: 4.6, to: 99, text: "The setter runs in from the serve, and OPP and OH1 switch sides." },
    ],
    takeaway: "Any gap counts, even a small one. A tie would be an overlap, but 0.3 m is legal.",
    expectLegal: true,
    expectViolations: [],
  },
  {
    id: "right-side-stack",
    title: "Head start",
    tag: "Overlap: depth",
    rotation: 3,
    serving: false,
    setup: "Serve receive. The opposite wants a head start on the attack.",
    serveAt: 3,
    duration: 5.4,
    keyframes: [
      { t: 1.6, spots: { 4: [3.0, 0.8], 3: [4.2, 1.4], 2: [6.6, 5.0], 1: [8.0, 6.4], 5: [1.8, 5.4], 6: [4.5, 6.8] } },
      { t: 2.3, spots: { 1: [8.0, 6.2] } },
      { t: 3, spots: { 1: [8.0, 4.6] } },
      { t: 4.4, spots: { 4: [6.0, 0.8], 2: [1.0, 2.9], 1: [8.2, 3.2], 3: [4.2, 2.2], 5: [1.8, 6.6], 6: [4.5, 7.2] } },
    ],
    captions: [
      { from: 3, to: 4.4, text: "OPP (right back) crept up past OH2 (right front) before the serve." },
      { from: 4.4, to: 99, text: "After contact, OPP can attack from the back row. Just not before." },
    ],
    takeaway: "Right front must be closer to the net than right back at the serve, even if right front is passing.",
    expectLegal: false,
    expectViolations: [{ a: 2, b: 1 }],
  },
];
