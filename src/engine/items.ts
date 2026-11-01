import { FIX_ITEM_COUNT, FIX_SEED_BASE, JUDGE_ITEM_COUNT, JUDGE_SEED_BASE } from "./config";
import { generateItem } from "./generate";
import type { Scenario } from "./types";

const LEGAL_PATTERN = [true, false, false, true];

export function buildJudgeSet(): Scenario[] {
  return Array.from({ length: JUDGE_ITEM_COUNT }, (_, i) =>
    generateItem({
      mode: "judge",
      rotation: i % 6,
      serving: (i + Math.floor(i / 6)) % 2 === 0,
      legal: LEGAL_PATTERN[i % 4] ?? true,
      difficulty: i < JUDGE_ITEM_COUNT / 2 ? "easy" : "hard",
      seed: JUDGE_SEED_BASE + i,
    }),
  );
}

export function buildFixSet(): Scenario[] {
  return Array.from({ length: FIX_ITEM_COUNT }, (_, i) =>
    generateItem({
      mode: "fix",
      rotation: Math.floor(i / 2),
      serving: i % 2 === 1,
      legal: false,
      violations: i % 3 === 2 ? 2 : 1,
      difficulty: i < FIX_ITEM_COUNT / 2 ? "easy" : "hard",
      seed: FIX_SEED_BASE + i,
    }),
  );
}
