import { describe, expect, it } from "vitest";
import { LESSON_STEPS } from "../lessons";
import { checkAlignment } from "../rules";

describe("Learn primer", () => {
  for (const s of LESSON_STEPS) {
    it(`${s.id} is ${s.expectLegal ? "legal" : "an overlap"}`, () => {
      expect(checkAlignment(s.players, s.serving).legal).toBe(s.expectLegal);
    });
  }
  it("overlap example flags left front vs center front", () => {
    const s = LESSON_STEPS.find((x) => x.id === "overlap-example")!;
    const v = checkAlignment(s.players, s.serving).violations;
    expect(v.map((x) => [x.a, x.b])).toEqual([[4, 3]]);
  });
});
