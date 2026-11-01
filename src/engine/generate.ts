import {
  BASE_X, COURT_SIZE, EASY_JITTER, HARD_CLOSE_MAX, HARD_CLOSE_MIN, ILLEGAL_EASY, ILLEGAL_HARD,
  MAX_GENERATOR_ATTEMPTS, SERVER_Y, TOKEN_RADIUS, TRICK_SERVER_CHANCE,
} from "./config";
import { PAIRS, checkAlignment, getLineup, POSITIONS, type PairDef } from "./rules";
import type { Difficulty, Mode, Player, Position, Scenario } from "./types";

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const uni = (r: Rng, a: number, b: number) => a + (b - a) * r();
const pick = <T,>(r: Rng, arr: T[]): T => arr[Math.floor(r() * arr.length)] as T;
const MIN = TOKEN_RADIUS;
const MAX = COURT_SIZE - TOKEN_RADIUS;
const round2 = (n: number) => Math.round(n * 100) / 100;
const inCourt = (n: number) => n >= MIN && n <= MAX;

export type GenerateOptions = {
  rotation: number;
  serving: boolean;
  legal: boolean;
  difficulty: Difficulty;
  seed: number;
  violations?: 1 | 2;
  mode?: Mode;
};

function applicablePairs(serving: boolean): PairDef[] {
  return PAIRS.filter((d) => !(serving && (d.a === 1 || d.b === 1)));
}

function legalLayout(r: Rng, serving: boolean, difficulty: Difficulty): Map<Position, { x: number; y: number }> {
  const m = new Map<Position, { x: number; y: number }>();
  const j = () => uni(r, -EASY_JITTER, EASY_JITTER);
  const fy = () => uni(r, 0.8, 3.4);
  const by = () => uni(r, 5.2, 8.3);
  m.set(4, { x: BASE_X.left + j(), y: fy() });
  m.set(3, { x: BASE_X.center + j(), y: fy() });
  m.set(2, { x: BASE_X.right + j(), y: fy() });
  m.set(5, { x: BASE_X.left + j(), y: by() });
  m.set(6, { x: BASE_X.center + j(), y: by() });
  m.set(1, { x: BASE_X.right + j(), y: by() });

  if (difficulty === "hard") {
    const count = r() < 0.5 ? 1 : 2;
    const pool = applicablePairs(serving);
    for (let i = 0; i < count; i++) {
      const d = pick(r, pool);
      const g = uni(r, HARD_CLOSE_MIN, HARD_CLOSE_MAX);
      const a = m.get(d.a)!;
      const b = m.get(d.b)!;
      if (d.want === "left") a.x = b.x - g;
      else if (d.want === "right") a.x = b.x + g;
      else {
        const mid = uni(r, 2.8, 3.8);
        a.y = mid;
        b.y = mid + g;
      }
    }
  }

  if (serving) {
    const s = m.get(1)!;
    s.y = SERVER_Y;
    const cb = m.get(6)!;
    s.x = r() < TRICK_SERVER_CHANCE ? uni(r, MIN, Math.max(MIN, cb.x - 0.5)) : uni(r, MIN, MAX);
  }
  return m;
}

function breakPair(r: Rng, m: Map<Position, { x: number; y: number }>, d: PairDef, difficulty: Difficulty) {
  const [lo, hi] = difficulty === "easy" ? ILLEGAL_EASY : ILLEGAL_HARD;
  const dist = uni(r, lo, hi);
  const a = m.get(d.a)!;
  const b = m.get(d.b)!;
  if (d.want === "left") a.x = b.x + dist;
  else if (d.want === "right") a.x = b.x - dist;
  else a.y = b.y + dist;
}

export function generateItem(opts: GenerateOptions): Scenario {
  const { rotation, serving, legal, difficulty, seed } = opts;
  const target = legal ? 0 : (opts.violations ?? 1);
  const r = mulberry32(seed);
  const lineup = getLineup(rotation);

  for (let attempt = 0; attempt < MAX_GENERATOR_ATTEMPTS; attempt++) {
    const m = legalLayout(r, serving, difficulty);
    if (!legal) {
      const pool = applicablePairs(serving);
      const used = new Set<Position>();
      for (let i = 0; i < target; i++) {
        const choices = pool.filter((d) => !used.has(d.a) && !used.has(d.b));
        if (!choices.length) break;
        const d = pick(r, choices);
        used.add(d.a);
        used.add(d.b);
        breakPair(r, m, d, difficulty);
      }
    }
    const players: Player[] = POSITIONS.map((p) => {
      const c = m.get(p)!;
      return { role: lineup[p], position: p, x: round2(c.x), y: round2(c.y) };
    });
    const onCourt = players.every(
      (p) => inCourt(p.x) && (serving && p.position === 1 ? true : inCourt(p.y)),
    );
    if (!onCourt) continue;
    const res = checkAlignment(players, serving);
    if (res.violations.length !== target) continue;
    if (legal && difficulty === "easy") {
      const minGap = Math.min(...res.pairs.filter((p) => p.status !== "exempt").map((p) => p.gap));
      if (minGap < 1.5) continue;
    }
    if (legal && difficulty === "hard") {
      const close = res.pairs.some(
        (p) => p.status === "ok" && p.gap >= HARD_CLOSE_MIN - 0.01 && p.gap <= HARD_CLOSE_MAX + 0.01,
      );
      if (!close) continue;
    }
    return { id: `${opts.mode ?? "judge"}-${seed}`, mode: opts.mode ?? "judge", rotation, serving, difficulty, players };
  }
  throw new Error(`Generator failed for seed ${seed}`);
}
