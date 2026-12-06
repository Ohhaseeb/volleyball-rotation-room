import { describe, expect, it } from "vitest";
import { CHECK_MASTERY_CONCEPT, CHECK_MASTERY_TOTAL } from "../config";
import {
  buildCheck, cleanPlayerCode, formFor, resultsCode, resultsSummary, scoreCheck, scoreItem,
  type CheckItem, type CheckResponse,
} from "../check";
import { buildJudgeSet } from "../items";
import { checkAlignment } from "../rules";
import type { Position } from "../types";

/** The response a perfect player would give. */
function perfect(item: CheckItem): CheckResponse {
  if (item.kind === "concept") return { kind: "concept", choice: item.question.answer };
  const res = checkAlignment(item.scenario.players, item.scenario.serving);
  if (res.legal) return { kind: "judge", answer: "legal", picks: [] };
  const v = res.violations[0]!;
  return { kind: "judge", answer: "illegal", picks: [v.a, v.b] };
}

describe("Skills check forms", () => {
  for (const form of ["A", "B"] as const) {
    describe(`form ${form}`, () => {
      const items = buildCheck(form);

      it("has 8 overlap items and 4 timing & rules questions", () => {
        expect(items.filter((i) => i.kind === "judge")).toHaveLength(8);
        expect(items.filter((i) => i.kind === "concept")).toHaveLength(4);
      });

      it("has 4 legal and 4 illegal overlap items, illegal ones with exactly one overlap", () => {
        const judge = items.filter((i): i is Extract<CheckItem, { kind: "judge" }> => i.kind === "judge");
        const results = judge.map((i) => checkAlignment(i.scenario.players, i.scenario.serving));
        expect(results.filter((r) => r.legal)).toHaveLength(4);
        for (const r of results.filter((x) => !x.legal)) expect(r.violations).toHaveLength(1);
      });

      it("covers all 6 rotations and both serving and receiving", () => {
        const judge = items.filter((i): i is Extract<CheckItem, { kind: "judge" }> => i.kind === "judge");
        expect(new Set(judge.map((i) => i.scenario.rotation)).size).toBe(6);
        expect(new Set(judge.map((i) => i.scenario.serving)).size).toBe(2);
      });

      it("covers each misconception once", () => {
        const skills = items.filter((i) => i.kind === "concept").map((i) => i.skill);
        expect(new Set(skills)).toEqual(new Set(["after-serve", "server-exempt", "neighbors-only", "timing"]));
      });

      it("every concept answer index is a real option", () => {
        for (const it of items) {
          if (it.kind === "concept") expect(it.question.options[it.question.answer]).toBeDefined();
        }
      });

      it("a perfect run scores full marks and mastery", () => {
        const s = scoreCheck(items, items.map(perfect));
        expect(s.total).toBe(items.length);
        expect(s.mastery).toBe(true);
      });

      it("is the same every time (fixed seeds)", () => {
        expect(buildCheck(form)).toEqual(items);
      });
    });
  }

  it("forms A and B use different overlap pictures", () => {
    const pos = (f: "A" | "B") => JSON.stringify(buildCheck(f).filter((i) => i.kind === "judge").map((i) => (i.kind === "judge" ? i.scenario.players : null)));
    expect(pos("A")).not.toEqual(pos("B"));
  });

  it("test items don't repeat the Judge practice set", () => {
    const practice = new Set(buildJudgeSet().map((s) => JSON.stringify(s.players)));
    for (const f of ["A", "B"] as const) {
      for (const it of buildCheck(f)) if (it.kind === "judge") expect(practice.has(JSON.stringify(it.scenario.players))).toBe(false);
    }
  });

  it("pre uses form A and post uses form B", () => {
    expect(formFor("pre")).toBe("A");
    expect(formFor("post")).toBe("B");
  });
});

describe("Skills check scoring", () => {
  const items = buildCheck("A");
  const illegal = items.find((i) => i.kind === "judge" && !checkAlignment(i.scenario.players, i.scenario.serving).legal)!;
  const legal = items.find((i) => i.kind === "judge" && checkAlignment(i.scenario.players, i.scenario.serving).legal)!;

  it("calling an overlap needs the right pair", () => {
    const right = perfect(illegal);
    expect(scoreItem(illegal, right)).toBe(true);
    if (right.kind !== "judge") throw new Error("expected a judge response");
    const [a, b] = right.picks as [Position, Position];
    const other = ([1, 2, 3, 4, 5, 6] as Position[]).find((p) => p !== a && p !== b)!;
    expect(scoreItem(illegal, { kind: "judge", answer: "illegal", picks: [a, other] })).toBe(false);
    expect(scoreItem(illegal, { kind: "judge", answer: "legal", picks: [] })).toBe(false);
  });

  it("calling a legal item an overlap is wrong", () => {
    expect(scoreItem(legal, { kind: "judge", answer: "illegal", picks: [4, 3] })).toBe(false);
  });

  it("a missing answer is wrong", () => {
    expect(scoreItem(legal, undefined)).toBe(false);
  });

  it("mastery needs both the total and the timing & rules threshold", () => {
    const answers = items.map(perfect);
    // Miss two concept questions: total can stay high but timing & rules drops below the bar.
    const conceptIdx = items.map((it, i) => (it.kind === "concept" ? i : -1)).filter((i) => i >= 0);
    for (const i of conceptIdx.slice(0, 4 - CHECK_MASTERY_CONCEPT + 1)) {
      const it = items[i]!;
      if (it.kind === "concept") answers[i] = { kind: "concept", choice: (it.question.answer + 1) % it.question.options.length };
    }
    const s = scoreCheck(items, answers);
    expect(s.total).toBeGreaterThanOrEqual(CHECK_MASTERY_TOTAL);
    expect(s.mastery).toBe(false);
  });
});

describe("Results summary", () => {
  const items = buildCheck("B");
  const score = scoreCheck(items, items.map(perfect));
  const base = { kind: "post" as const, form: "B" as const, player: "T7-04", score, seconds: 251, items, finishedAt: new Date(2026, 11, 6, 15, 4) };

  it("has one spreadsheet-friendly code line", () => {
    expect(resultsCode(base)).toBe(
      "FR1;player=T7-04;test=post;form=B;total=12/12;align=8/8;rules=4/4;mastery=1;items=111111111111;secs=251",
    );
  });

  it("the readable summary includes the code, score and time", () => {
    const text = resultsSummary(base);
    expect(text).toContain("Player code: T7-04");
    expect(text).toContain("Score: 12/12");
    expect(text).toContain("4m 11s");
    expect(text).toContain("Finished: 2026-12-06 15:04");
    expect(text).toContain(`Code: ${resultsCode(base)}`);
  });

  it("cleans player codes so no names or symbols get in", () => {
    expect(cleanPlayerCode(" t7-04 ")).toBe("T7-04");
    expect(cleanPlayerCode("Jane Smith!;")).toBe("JANESMITH");
    expect(cleanPlayerCode("ABCDEFGHIJKLMNOP")).toHaveLength(12);
  });
});
