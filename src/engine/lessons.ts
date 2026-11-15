// Learn primer steps. Pure data; legality is always decided by checkAlignment.
import { basePositions } from "./rules";
import type { Player, Position } from "./types";

export type LessonStep = {
  id: string;
  title: string;
  body: string[];
  players: Player[];
  serving: boolean;
  /** Pairs to outline on the court while explaining. */
  focus: Array<{ a: Position; b: Position }>;
  /** What checkAlignment must say for this step (enforced by tests). */
  expectLegal: boolean;
  showVerdict: boolean;
};

const move = (players: Player[], moves: Partial<Record<Position, { x?: number; y?: number }>>) =>
  players.map((p) => ({ ...p, ...(moves[p.position] ?? {}) }));

const base = basePositions(0, false);

export const LESSON_STEPS: LessonStep[] = [
  {
    id: "spots",
    title: "Six spots on the court",
    body: [
      "Every player has a spot in the rotation. Front row: left front (4), center front (3), right front (2). Back row: left back (5), center back (6), right back (1).",
      "The net is at the top. Your spot is about who you're next to, not where you physically stand.",
    ],
    players: base, serving: false, focus: [], expectLegal: true, showVerdict: false,
  },
  {
    id: "side",
    title: "Rule 1: Left-to-right neighbors",
    body: [
      "In each row, players next to each other must stay in order from side to side.",
      "Left front must be left of center front. Right front must be right of center front. Same for the back row.",
    ],
    players: base, serving: false, focus: [{ a: 4, b: 3 }, { a: 2, b: 3 }, { a: 5, b: 6 }, { a: 1, b: 6 }], expectLegal: true, showVerdict: false,
  },
  {
    id: "depth",
    title: "Rule 2: Front-to-back partners",
    body: [
      "Each front-row player must be closer to the net than the back-row player directly behind them.",
      "That's 3 more checks: 4 in front of 5, 3 in front of 6, 2 in front of 1. Seven checks total. Diagonals don't count!",
    ],
    players: base, serving: false, focus: [{ a: 4, b: 5 }, { a: 3, b: 6 }, { a: 2, b: 1 }], expectLegal: true, showVerdict: false,
  },
  {
    id: "legal-example",
    title: "Example: a legal stack",
    body: [
      "Teams shift around a lot in serve receive. Here the left front slid toward the middle and the center back dropped deep.",
      "It looks messy, but every one of the seven checks is still in order, so it's legal.",
    ],
    players: move(base, { 4: { x: 3.6, y: 1 }, 3: { x: 4.4, y: 2.6 }, 6: { x: 4.5, y: 7.8 }, 5: { x: 1.8, y: 5.6 } }),
    serving: false, focus: [], expectLegal: true, showVerdict: true,
  },
  {
    id: "overlap-example",
    title: "Example: an overlap",
    body: [
      "Now left front drifted past center front toward the right sideline.",
      "Even half a step too far is an overlap. The ref blows the whistle and the other team gets the point.",
    ],
    players: move(base, { 4: { x: 5.2 } }),
    serving: false, focus: [], expectLegal: false, showVerdict: true,
  },
  {
    id: "server",
    title: "The server is free",
    body: [
      "When your team serves, the server (right back) is behind the end line and doesn't count for overlaps.",
      "Everyone else still has to be in order.",
    ],
    players: basePositions(0, true), serving: true, focus: [], expectLegal: true, showVerdict: true,
  },
  {
    id: "after",
    title: "Only at the serve",
    body: [
      "The rule only applies at the moment the ball is served. After contact, everyone can run anywhere.",
      "That's why teams stack and shift: they get as close to their real spot as the rule allows. Ready to practice?",
    ],
    players: base, serving: false, focus: [], expectLegal: true, showVerdict: false,
  },
];
