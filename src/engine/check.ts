// Skills check: a short pre/post test with no feedback until the end.
// Two parallel forms (A before practice, B after) so players don't see the same items twice.
// Judge items are graded by checkAlignment; concept items target timing and rule misconceptions.
import { CHECK_MASTERY_CONCEPT, CHECK_MASTERY_TOTAL, CHECK_PLAYER_CODE_MAX, CHECK_SEED_A, CHECK_SEED_B } from "./config";
import { generateItem } from "./generate";
import { checkAlignment } from "./rules";
import type { Difficulty, Position, Scenario } from "./types";

export type CheckForm = "A" | "B";
export type CheckKind = "pre" | "post";
export type Skill = "alignment" | "after-serve" | "server-exempt" | "neighbors-only" | "timing";

export const SKILL_LABEL: Record<Skill, string> = {
  alignment: "Spot the overlap",
  "after-serve": "Moving after the serve",
  "server-exempt": "Server is exempt",
  "neighbors-only": "Only neighbors count",
  timing: "Only the moment of serve counts",
};

export type ConceptQuestion = { prompt: string; options: string[]; answer: number };

export type CheckItem =
  | { kind: "judge"; id: string; skill: "alignment"; scenario: Scenario }
  | { kind: "concept"; id: string; skill: Exclude<Skill, "alignment">; question: ConceptQuestion };

export type CheckResponse =
  | { kind: "judge"; answer: "legal" | "illegal"; picks: Position[] }
  | { kind: "concept"; choice: number };

// Same blueprint for both forms; form B shifts rotations by 3 and uses other seeds.
const JUDGE_BLUEPRINT: Array<{ rotation: number; serving: boolean; legal: boolean; difficulty: Difficulty }> = [
  { rotation: 0, serving: false, legal: true, difficulty: "easy" },
  { rotation: 1, serving: true, legal: false, difficulty: "easy" },
  { rotation: 2, serving: false, legal: false, difficulty: "easy" },
  { rotation: 3, serving: true, legal: true, difficulty: "easy" },
  { rotation: 4, serving: false, legal: true, difficulty: "hard" },
  { rotation: 5, serving: true, legal: false, difficulty: "hard" },
  { rotation: 1, serving: false, legal: false, difficulty: "hard" },
  { rotation: 3, serving: true, legal: true, difficulty: "hard" },
];

// Each misconception has one question per form (parallel, not identical).
const CONCEPTS: Record<CheckForm, Array<{ skill: Exclude<Skill, "alignment">; question: ConceptQuestion }>> = {
  A: [
    {
      skill: "after-serve",
      question: {
        prompt: "Right after the ball is served, your setter runs from right back up to the net, passing in front of the right front player. Is that an overlap?",
        options: ["No. After the serve, players can move anywhere.", "Yes. The setter passed the right front player.", "Only if the setter touches the ball."],
        answer: 0,
      },
    },
    {
      skill: "server-exempt",
      question: {
        prompt: "Your team is serving. The server stands behind the end line on the far left side. Your center back is in the middle of the court. Is that an overlap?",
        options: ["Yes. Right back must be right of center back.", "No. The server doesn't count for overlaps.", "Only if the server steps on the line."],
        answer: 1,
      },
    },
    {
      skill: "neighbors-only",
      question: {
        prompt: "At the serve, your left front player is standing to the right of your center back. Everyone else is in order. Is that an overlap?",
        options: ["Yes. Left front must be left of everyone.", "Yes. Front row players must stay on the left.", "No. Left front and center back aren't compared."],
        answer: 2,
      },
    },
    {
      skill: "timing",
      question: {
        prompt: "While walking on, your left front is to the right of center front, then slides back to the left just before the ball is served. Is that legal?",
        options: ["Yes. Only the moment of serve counts.", "No. Left front was out of order before the serve.", "Only if the referee didn't see it."],
        answer: 0,
      },
    },
  ],
  B: [
    {
      skill: "after-serve",
      question: {
        prompt: "After the serve, your opposite and your outside hitter switch sides of the court. Is that legal?",
        options: ["No. Players must stay in their rotation spot.", "Yes. After the serve, players can move anywhere.", "Only if they switch back before the next serve."],
        answer: 1,
      },
    },
    {
      skill: "server-exempt",
      question: {
        prompt: "Your team is serving, and the server is standing to the left of your center back. Is that an overlap?",
        options: ["No. The server doesn't count for overlaps.", "Yes. Right back must be right of center back.", "Yes, unless the server is a setter."],
        answer: 0,
      },
    },
    {
      skill: "neighbors-only",
      question: {
        prompt: "At the serve, your left back is closer to the net than your center front. Everyone else is in order. Is that an overlap?",
        options: ["Yes. Back row players must be behind the whole front row.", "No. Left back and center front aren't compared.", "Yes, because left back is in front of the attack line."],
        answer: 1,
      },
    },
    {
      skill: "timing",
      question: {
        prompt: "Half a second before the serve, your center back steps in front of your center front and is still there when the ball is hit. Is that legal?",
        options: ["Yes. It was only half a second.", "Yes. The rule only matters after the serve.", "No. At the serve, center front must be closer to the net."],
        answer: 2,
      },
    },
  ],
};

export function buildCheck(form: CheckForm): CheckItem[] {
  const seedBase = form === "A" ? CHECK_SEED_A : CHECK_SEED_B;
  const shift = form === "A" ? 0 : 3;
  const judge: CheckItem[] = JUDGE_BLUEPRINT.map((b, i) => ({
    kind: "judge",
    id: `${form}-J${i + 1}`,
    skill: "alignment",
    scenario: generateItem({ ...b, rotation: (b.rotation + shift) % 6, seed: seedBase + i, mode: "check" }),
  }));
  const concepts: CheckItem[] = CONCEPTS[form].map((c, i) => ({ kind: "concept", id: `${form}-C${i + 1}`, ...c }));
  return [...judge, ...concepts];
}

export const formFor = (kind: CheckKind): CheckForm => (kind === "pre" ? "A" : "B");

export function scoreItem(item: CheckItem, response: CheckResponse | undefined): boolean {
  if (!response || response.kind !== item.kind) return false;
  if (item.kind === "concept") return response.kind === "concept" && response.choice === item.question.answer;
  if (response.kind !== "judge") return false;
  const res = checkAlignment(item.scenario.players, item.scenario.serving);
  if (response.answer === "legal") return res.legal;
  return !res.legal && res.violations.some((v) => response.picks.includes(v.a) && response.picks.includes(v.b));
}

export type CheckScore = {
  total: number;
  max: number;
  alignment: number;
  alignmentMax: number;
  concept: number;
  conceptMax: number;
  mastery: boolean;
  perItem: boolean[];
};

export function scoreCheck(items: CheckItem[], responses: Array<CheckResponse | undefined>): CheckScore {
  const perItem = items.map((it, i) => scoreItem(it, responses[i]));
  const count = (kind: CheckItem["kind"], onlyRight: boolean) =>
    items.filter((it, i) => it.kind === kind && (!onlyRight || perItem[i])).length;
  const alignment = count("judge", true);
  const concept = count("concept", true);
  const total = alignment + concept;
  return {
    total,
    max: items.length,
    alignment,
    alignmentMax: count("judge", false),
    concept,
    conceptMax: count("concept", false),
    mastery: total >= CHECK_MASTERY_TOTAL && concept >= CHECK_MASTERY_CONCEPT,
    perItem,
  };
}

/** Letters, numbers and dashes only, uppercased. Coaches hand these out so no real names are collected. */
export function cleanPlayerCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, CHECK_PLAYER_CODE_MAX);
}

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** One line a spreadsheet can split on ";" to pair pre and post results by player code. */
export function resultsCode(o: { kind: CheckKind; form: CheckForm; player: string; score: CheckScore; seconds: number }): string {
  const items = o.score.perItem.map((ok) => (ok ? "1" : "0")).join("");
  return [
    "FR1",
    `player=${o.player}`,
    `test=${o.kind}`,
    `form=${o.form}`,
    `total=${o.score.total}/${o.score.max}`,
    `align=${o.score.alignment}/${o.score.alignmentMax}`,
    `rules=${o.score.concept}/${o.score.conceptMax}`,
    `mastery=${o.score.mastery ? 1 : 0}`,
    `items=${items}`,
    `secs=${Math.round(o.seconds)}`,
  ].join(";");
}

export function resultsSummary(o: {
  kind: CheckKind;
  form: CheckForm;
  player: string;
  score: CheckScore;
  seconds: number;
  items: CheckItem[];
  finishedAt: Date;
}): string {
  const s = o.score;
  const mins = Math.floor(o.seconds / 60);
  const secs = Math.round(o.seconds % 60);
  const missed = o.items.filter((_, i) => !s.perItem[i]).map((it) => SKILL_LABEL[it.skill]);
  const missedSkills = [...new Set(missed)];
  return [
    "FILM ROOM SKILLS CHECK",
    `Player code: ${o.player}`,
    `Test: ${o.kind === "pre" ? "Before practice (pre-test)" : "After practice (post-test)"}, form ${o.form}`,
    `Finished: ${stamp(o.finishedAt)} (${mins}m ${pad(secs)}s)`,
    `Score: ${s.total}/${s.max}`,
    `  Spot the overlap: ${s.alignment}/${s.alignmentMax}`,
    `  Timing & rules: ${s.concept}/${s.conceptMax}`,
    `Mastery: ${s.mastery ? "Yes" : "Not yet"} (needs ${CHECK_MASTERY_TOTAL}/${s.max} with ${CHECK_MASTERY_CONCEPT}/${s.conceptMax} timing & rules)`,
    `Missed: ${missedSkills.length ? missedSkills.join(", ") : "none"}`,
    `Code: ${resultsCode(o)}`,
  ].join("\n");
}
