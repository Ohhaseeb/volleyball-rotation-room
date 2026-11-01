import { describe, expect, it } from "vitest";
import {
  PAIRS, basePositions, checkAlignment, checkCoachingGoals, getLineup, positionOfRole,
} from "../rules";
import { generateItem } from "../generate";
import { buildFixSet, buildJudgeSet } from "../items";
import type { Player, Position } from "../types";

const at = (ps: Player[], pos: Position) => ps.find((p) => p.position === pos)!;
const receiving = (k = 0) => basePositions(k, false).map((p) => ({ ...p }));

describe("base positions", () => {
  for (let k = 0; k < 6; k++)
    for (const serving of [true, false])
      it(`rotation ${k + 1} ${serving ? "serving" : "receiving"} is legal`, () => {
        expect(checkAlignment(basePositions(k, serving), serving).legal).toBe(true);
      });
});

describe("flipping each pair", () => {
  for (const d of PAIRS)
    it(`flip ${d.a}-${d.b} gives exactly that violation`, () => {
      const ps = receiving();
      const a = at(ps, d.a), b = at(ps, d.b);
      if (d.want === "left") a.x = b.x + 0.5;
      else if (d.want === "right") a.x = b.x - 0.5;
      else a.y = b.y + 0.5;
      const res = checkAlignment(ps, false);
      expect(res.violations).toHaveLength(1);
      expect(res.violations[0]).toMatchObject({ a: d.a, b: d.b, kind: d.kind });
    });
});

describe("ties", () => {
  it("lateral tie is an overlap", () => {
    const ps = receiving();
    at(ps, 4).x = at(ps, 3).x;
    expect(checkAlignment(ps, false).violations.map((v) => [v.a, v.b])).toEqual([[4, 3]]);
  });
  it("depth tie is an overlap", () => {
    const ps = receiving();
    at(ps, 3).y = at(ps, 6).y;
    expect(checkAlignment(ps, false).violations.map((v) => [v.a, v.b])).toEqual([[3, 6]]);
  });
});

describe("non-compared pairs", () => {
  it("LF right of CB is legal", () => {
    const ps = receiving();
    at(ps, 6).x = 3.5; at(ps, 4).x = 4; at(ps, 3).x = 5; at(ps, 5).x = 1;
    expect(checkAlignment(ps, false).legal).toBe(true);
  });
  it("LB closer to the net than CF is legal", () => {
    const ps = receiving();
    at(ps, 3).y = 3; at(ps, 4).y = 1; at(ps, 5).y = 2;
    expect(checkAlignment(ps, false).legal).toBe(true);
  });
  it("RB left of LF is legal when compared pairs are in order", () => {
    const ps = receiving();
    // LF far right-ish, RB still right of CB
    at(ps, 4).x = 6; at(ps, 3).x = 7; at(ps, 2).x = 8.3;
    at(ps, 5).x = 0.8; at(ps, 6).x = 1.5; at(ps, 1).x = 3;
    expect(at(ps, 1).x).toBeLessThan(at(ps, 4).x);
    expect(checkAlignment(ps, false).legal).toBe(true);
  });
});

describe("server exemption", () => {
  it("server left of CB is legal while serving, not while receiving", () => {
    const serving = basePositions(0, true).map((p) => ({ ...p }));
    at(serving, 1).x = 1;
    expect(checkAlignment(serving, true).legal).toBe(true);
    expect(checkAlignment(serving, true).pairs.filter((p) => p.status === "exempt")).toHaveLength(2);
    const rec = serving.map((p) => ({ ...p }));
    at(rec, 1).y = 6.5;
    const res = checkAlignment(rec, false);
    expect(res.legal).toBe(false);
    expect(res.violations.map((v) => [v.a, v.b])).toEqual([[1, 6]]);
  });
});

describe("getLineup", () => {
  it("rotation 0 matches the serving order", () => {
    expect(getLineup(0)).toEqual({ 1: "S", 2: "OH1", 3: "MB1", 4: "OPP", 5: "OH2", 6: "MB2" });
  });
  it("formula holds for all rotations", () => {
    const order = ["S", "OH1", "MB1", "OPP", "OH2", "MB2"];
    for (let k = 0; k < 6; k++) {
      const l = getLineup(k);
      order.forEach((role, i) => expect(l[((((i - k) % 6) + 6) % 6 + 1) as Position]).toBe(role));
    }
  });
  it("setter goes 1, 6, 5, 4, 3, 2", () => {
    expect([0, 1, 2, 3, 4, 5].map((k) => positionOfRole(k, "S"))).toEqual([1, 6, 5, 4, 3, 2]);
  });
});

describe("coaching goals", () => {
  it("counts setter hidden and passers", () => {
    const ps = receiving(0); // S in RB at y=6.5
    expect(checkCoachingGoals(ps)).toEqual({ setterHidden: false, passers: 2 });
    at(ps, 1).y = 4; // setter at exactly 4 m is hidden
    at(ps, 3).y = 5; // MB1 at exactly 5 m is a passer
    expect(checkCoachingGoals(ps)).toEqual({ setterHidden: true, passers: 3 });
    at(ps, 1).y = 4.1;
    expect(checkCoachingGoals(ps).setterHidden).toBe(false);
  });
});

describe("generator", () => {
  it("legal items have 0 violations and illegal exactly 1 over 200 seeds", () => {
    for (let seed = 0; seed < 200; seed++) {
      const rotation = seed % 6;
      const serving = seed % 2 === 0;
      for (const difficulty of ["easy", "hard"] as const) {
        const l = generateItem({ rotation, serving, legal: true, difficulty, seed });
        expect(checkAlignment(l.players, serving).violations).toHaveLength(0);
        const i = generateItem({ rotation, serving, legal: false, difficulty, seed });
        expect(checkAlignment(i.players, serving).violations).toHaveLength(1);
      }
    }
  });
  it("same seed gives the same item", () => {
    const o = { rotation: 2, serving: true, legal: false, difficulty: "hard" as const, seed: 42 };
    expect(generateItem(o)).toEqual(generateItem(o));
  });
  it("fixed sets have the right shape", () => {
    const j = buildJudgeSet();
    expect(j).toHaveLength(30);
    expect(new Set(j.map((s) => s.rotation)).size).toBe(6);
    const fix = buildFixSet();
    expect(fix).toHaveLength(12);
    for (const s of fix) {
      const n = checkAlignment(s.players, s.serving).violations.length;
      expect(n === 1 || n === 2).toBe(true);
    }
  });
});
