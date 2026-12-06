export type Role = "S" | "OH1" | "MB1" | "OPP" | "OH2" | "MB2";
export type Position = 1 | 2 | 3 | 4 | 5 | 6;
export type Player = { role: Role; position: Position; x: number; y: number };
export type Mode = "judge" | "fix" | "build" | "sandbox" | "check";
export type Difficulty = "easy" | "hard";
export type Scenario = {
  id: string;
  mode: Mode;
  rotation: number;
  serving: boolean;
  difficulty?: Difficulty;
  players: Player[];
};
export type PairKind = "lateral" | "depth";
export type Violation = { a: Position; b: Position; kind: PairKind; gap: number; message: string };
export type PairResult = {
  a: Position;
  b: Position;
  kind: PairKind;
  status: "ok" | "overlap" | "exempt";
  gap: number;
};
export type AlignmentResult = { legal: boolean; violations: Violation[]; pairs: PairResult[] };
