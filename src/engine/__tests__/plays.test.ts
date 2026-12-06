import { describe, expect, it } from "vitest";
import { COURT_SIZE, MIN_PASSERS } from "../config";
import { phaseAt, playBallAt, playersAt, PLAYS, receiveAlignment, X_PLAY } from "../plays";
import type { Spot } from "../film";

/** Where two segments cross, as fractions along each, or null. */
function crossing(a0: Spot, a1: Spot, b0: Spot, b1: Spot): { s: number; u: number } | null {
  const dax = a1[0] - a0[0], day = a1[1] - a0[1];
  const dbx = b1[0] - b0[0], dby = b1[1] - b0[1];
  const den = dax * dby - day * dbx;
  if (den === 0) return null;
  const s = ((b0[0] - a0[0]) * dby - (b0[1] - a0[1]) * dbx) / den;
  const u = ((b0[0] - a0[0]) * day - (b0[1] - a0[1]) * dax) / den;
  return s >= 0 && s <= 1 && u >= 0 && u <= 1 ? { s, u } : null;
}

describe("Plays", () => {
  for (const play of PLAYS) {
    describe(play.id, () => {
      it("starts from a legal receive alignment at the serve", () => {
        const { result } = receiveAlignment(play);
        expect(result.violations).toEqual([]);
        expect(result.legal).toBe(true);
      });

      it("hides the setter with enough passers at the serve", () => {
        const { goals } = receiveAlignment(play);
        expect(goals.setterHidden).toBe(true);
        expect(goals.passers).toBeGreaterThanOrEqual(MIN_PASSERS);
      });

      it("keeps every player on the court the whole time", () => {
        for (let t = 0; t <= play.duration; t += 0.05) {
          for (const p of playersAt(play, t)) {
            expect(p.x).toBeGreaterThanOrEqual(0);
            expect(p.x).toBeLessThanOrEqual(COURT_SIZE);
            expect(p.y).toBeGreaterThanOrEqual(0);
            expect(p.y).toBeLessThanOrEqual(COURT_SIZE);
          }
        }
      });

      it("has tracks in time order and phases that cover the whole play", () => {
        for (const track of Object.values(play.tracks)) {
          const ts = track.map((k) => k.t);
          expect(ts).toEqual([...ts].sort((a, b) => a - b));
        }
        expect(play.phases[0]!.from).toBe(0);
        expect(play.phases.at(-1)!.to).toBe(play.duration);
        play.phases.slice(1).forEach((ph, i) => expect(ph.from).toBe(play.phases[i]!.to));
      });

      it("labels a phase at every moment", () => {
        expect(phaseAt(play, 0)).toBe(0);
        expect(phaseAt(play, play.duration)).toBe(play.phases.length - 1);
      });

      it("route arrows match where the players actually run", () => {
        for (const r of play.routes) {
          const track = play.tracks[r.position];
          const near = (s: Spot) => track.some((k) => Math.hypot(k.at[0] - s[0], k.at[1] - s[1]) < 1e-9);
          expect(near(r.from)).toBe(true);
          expect(near(r.to)).toBe(true);
        }
      });
    });
  }
});

describe("X play", () => {
  const [mid, out] = X_PLAY.crossing;
  const route = (p: number) => X_PLAY.routes.find((r) => r.position === p)!;
  const same = (a: Spot, b: Spot) => a[0] === b[0] && a[1] === b[1];

  it("the middle's and outside's approach routes cross (the X)", () => {
    const a = route(mid), b = route(out);
    expect(crossing(a.from, a.to, b.from, b.to)).not.toBeNull();
  });

  it("the middle goes first and the outside cuts behind", () => {
    const midTrack = X_PLAY.tracks[mid];
    const outTrack = X_PLAY.tracks[out];
    const midHit = midTrack.find((k) => same(k.at, route(mid).to))!.t;
    const outHit = outTrack.find((k) => same(k.at, route(out).to))!.t;
    expect(midHit).toBeLessThan(outHit);
  });

  it("the ball meets the outside hitter at contact", () => {
    const outHitT = X_PLAY.tracks[out].find((k) => same(k.at, route(out).to))!.t;
    const ball = playBallAt(X_PLAY, outHitT)!;
    const hitter = playersAt(X_PLAY, outHitT).find((p) => p.position === out)!;
    expect(Math.hypot(ball.x - hitter.x, ball.y - hitter.y)).toBeLessThan(0.6);
  });

  it("the ball reaches the setter after the setter reaches the target", () => {
    const setterAtTarget = X_PLAY.tracks[6].find((k) => k.at[1] < 1)!.t;
    const ballAtSetter = X_PLAY.ball.find((b) => b.at[0] === 6.0 && b.at[1] < 1)!.t;
    expect(setterAtTarget).toBeLessThanOrEqual(ballAtSetter);
  });

  it("the ball is only in play from the serve to the kill", () => {
    expect(playBallAt(X_PLAY, X_PLAY.serveAt - 0.1)).toBeNull();
    expect(playBallAt(X_PLAY, X_PLAY.duration)).toBeNull();
  });
});
