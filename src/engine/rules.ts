import { BASE_BACK_Y, BASE_FRONT_Y, BASE_X, SERVER_Y, PASSER_MIN_Y, SETTER_HIDDEN_MAX_Y } from "./config";
import type { AlignmentResult, PairKind, PairResult, Player, Position, Role, Violation } from "./types";

export const SERVING_ORDER: Role[] = ["S", "OH1", "MB1", "OPP", "OH2", "MB2"];
export const POSITIONS: Position[] = [1, 2, 3, 4, 5, 6];

export const POSITION_CODE: Record<Position, string> = {
  1: "RB", 2: "RF", 3: "CF", 4: "LF", 5: "LB", 6: "CB",
};
export const POSITION_NAME: Record<Position, string> = {
  1: "right back", 2: "right front", 3: "center front",
  4: "left front", 5: "left back", 6: "center back",
};

/** The 7 compared pairs. `a` must be on the `want` side of `b`. */
export type PairDef = {
  a: Position;
  b: Position;
  kind: PairKind;
  want: "left" | "right" | "net";
};
export const PAIRS: PairDef[] = [
  { a: 4, b: 3, kind: "lateral", want: "left" },
  { a: 2, b: 3, kind: "lateral", want: "right" },
  { a: 5, b: 6, kind: "lateral", want: "left" },
  { a: 1, b: 6, kind: "lateral", want: "right" },
  { a: 4, b: 5, kind: "depth", want: "net" },
  { a: 3, b: 6, kind: "depth", want: "net" },
  { a: 2, b: 1, kind: "depth", want: "net" },
];

/** Positive gap = in order by that many meters. Zero or negative = overlap. */
export function pairGap(def: PairDef, a: Player, b: Player): number {
  if (def.want === "left") return b.x - a.x;
  if (def.want === "right") return a.x - b.x;
  return b.y - a.y;
}

export function rotationIndex(k: number): number {
  return ((k % 6) + 6) % 6;
}

export function getLineup(rotation: number): Record<Position, Role> {
  const k = rotationIndex(rotation);
  const out = {} as Record<Position, Role>;
  SERVING_ORDER.forEach((role, i) => {
    out[((((i - k) % 6) + 6) % 6 + 1) as Position] = role;
  });
  return out;
}

export function positionOfRole(rotation: number, role: Role): Position {
  const lineup = getLineup(rotation);
  return POSITIONS.find((p) => lineup[p] === role)!;
}

export function rotationLabel(rotation: number): string {
  const k = rotationIndex(rotation);
  const sp = positionOfRole(k, "S");
  return `Rotation ${k + 1} of 6 · Setter in ${POSITION_NAME[sp]} (${sp})`;
}

const X_OF: Record<Position, number> = {
  4: BASE_X.left, 3: BASE_X.center, 2: BASE_X.right,
  5: BASE_X.left, 6: BASE_X.center, 1: BASE_X.right,
};
export const isFront = (p: Position) => p === 2 || p === 3 || p === 4;

export function basePositions(rotation: number, serving: boolean): Player[] {
  const lineup = getLineup(rotation);
  return POSITIONS.map((p) => ({
    role: lineup[p],
    position: p,
    x: X_OF[p],
    y: serving && p === 1 ? SERVER_Y : isFront(p) ? BASE_FRONT_Y : BASE_BACK_Y,
  }));
}

export function describePlayer(p: Player): string {
  return `${p.role} (${POSITION_NAME[p.position]})`;
}

function violationMessage(def: PairDef, a: Player, b: Player): string {
  const target =
    def.want === "net" ? "the net" : def.want === "left" ? "the left sideline" : "the right sideline";
  return `Overlap: ${describePlayer(a)} must be closer to ${target} than ${describePlayer(b)} at the serve. After the serve, they can switch.`;
}

export function checkAlignment(players: Player[], serving: boolean): AlignmentResult {
  const byPos = new Map<Position, Player>();
  for (const p of players) byPos.set(p.position, p);
  const pairs: PairResult[] = [];
  const violations: Violation[] = [];
  for (const def of PAIRS) {
    const a = byPos.get(def.a);
    const b = byPos.get(def.b);
    if (!a || !b) throw new Error(`Missing player in position ${!a ? def.a : def.b}`);
    const gap = pairGap(def, a, b);
    const exempt = serving && (def.a === 1 || def.b === 1);
    const status = exempt ? "exempt" : gap > 0 ? "ok" : "overlap";
    pairs.push({ a: def.a, b: def.b, kind: def.kind, status, gap });
    if (status === "overlap") {
      violations.push({ a: def.a, b: def.b, kind: def.kind, gap, message: violationMessage(def, a, b) });
    }
  }
  return { legal: violations.length === 0, violations, pairs };
}

export function pairDef(a: Position, b: Position): PairDef {
  return PAIRS.find((d) => d.a === a && d.b === b)!;
}

export function checkCoachingGoals(players: Player[]): { setterHidden: boolean; passers: number } {
  const setter = players.find((p) => p.role === "S");
  return {
    setterHidden: !!setter && setter.y <= SETTER_HIDDEN_MAX_Y,
    passers: players.filter((p) => p.role !== "S" && p.y >= PASSER_MIN_Y).length,
  };
}
