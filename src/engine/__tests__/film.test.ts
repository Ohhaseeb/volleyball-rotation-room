import { describe, expect, it } from "vitest";
import { COURT_SIZE, SERVE_ZONE_DEPTH } from "../config";
import { ballAt, captionAt, FILM_CLIPS, frameAt, gradeClip, huddleSpots, resolveKeyframes, serveFrame } from "../film";

describe("Film Room clips", () => {
  for (const clip of FILM_CLIPS) {
    describe(clip.id, () => {
      it(`is ${clip.expectLegal ? "legal" : "an overlap"} at the serve`, () => {
        const res = gradeClip(clip);
        expect(res.legal).toBe(clip.expectLegal);
        expect(res.violations.map((v) => ({ a: v.a, b: v.b }))).toEqual(clip.expectViolations);
      });

      it("has a keyframe exactly at serve contact, inside the clip", () => {
        expect(clip.keyframes.some((k) => k.t === clip.serveAt)).toBe(true);
        expect(clip.serveAt).toBeLessThan(clip.duration);
      });

      it("keyframes are in time order", () => {
        const ts = clip.keyframes.map((k) => k.t);
        expect(ts).toEqual([...ts].sort((a, b) => a - b));
        expect(ts[0]).toBeGreaterThan(0);
      });

      it("only the server is off the court at the serve", () => {
        for (const p of serveFrame(clip)) {
          const isServer = clip.serving && p.position === 1;
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(COURT_SIZE);
          if (isServer) {
            expect(p.y).toBeGreaterThan(COURT_SIZE);
            expect(p.y).toBeLessThanOrEqual(COURT_SIZE + SERVE_ZONE_DEPTH);
          } else {
            expect(p.y).toBeGreaterThanOrEqual(0);
            expect(p.y).toBeLessThanOrEqual(COURT_SIZE);
          }
        }
      });

      it("has captions for the post-serve part", () => {
        expect(captionAt(clip, clip.serveAt + 0.1)).not.toBeNull();
      });
    });
  }

  it("covers all 6 rotations, serving and receiving, legal and illegal", () => {
    expect(new Set(FILM_CLIPS.map((c) => c.rotation)).size).toBe(6);
    expect(FILM_CLIPS.some((c) => c.serving)).toBe(true);
    expect(FILM_CLIPS.some((c) => !c.serving)).toBe(true);
    expect(FILM_CLIPS.some((c) => c.expectLegal)).toBe(true);
    expect(FILM_CLIPS.some((c) => !c.expectLegal)).toBe(true);
  });

  it("clip ids are unique", () => {
    expect(new Set(FILM_CLIPS.map((c) => c.id)).size).toBe(FILM_CLIPS.length);
  });

  it("the late-arrival clip is out of order before the serve but legal at it", () => {
    const clip = FILM_CLIPS.find((c) => c.id === "late-arrival")!;
    const early = frameAt(clip, 2);
    const lf = early.find((p) => p.position === 4)!;
    const cf = early.find((p) => p.position === 3)!;
    expect(lf.x).toBeGreaterThan(cf.x);
    expect(gradeClip(clip).legal).toBe(true);
  });
});

describe("Film Room playback math", () => {
  const clip = FILM_CLIPS[0]!;

  it("starts in the huddle", () => {
    const h = huddleSpots();
    for (const p of frameAt(clip, 0)) {
      expect(p.x).toBeCloseTo(h[p.position][0]);
      expect(p.y).toBeCloseTo(h[p.position][1]);
    }
  });

  it("hits keyframes exactly and clamps outside the clip", () => {
    const frames = resolveKeyframes(clip);
    const k = frames[1]!;
    for (const p of frameAt(clip, k.t)) {
      expect(p.x).toBeCloseTo(k.spots[p.position][0]);
      expect(p.y).toBeCloseTo(k.spots[p.position][1]);
    }
    expect(frameAt(clip, -5)).toEqual(frameAt(clip, 0));
    expect(frameAt(clip, 999)).toEqual(frameAt(clip, clip.duration));
  });

  it("uses the lineup for roles", () => {
    const s = frameAt(clip, 1).find((p) => p.role === "S")!;
    expect(s.position).toBe(1);
  });

  it("shows the ball only around the serve when receiving", () => {
    expect(ballAt(clip, clip.serveAt - 0.5)).toBeNull();
    expect(ballAt(clip, clip.serveAt + 0.4)).not.toBeNull();
    expect(ballAt(clip, clip.duration)).toBeNull();
  });

  it("shows the ball in the server's hand before a serve", () => {
    const serving = FILM_CLIPS.find((c) => c.serving)!;
    expect(ballAt(serving, serving.serveAt - 0.2)).not.toBeNull();
  });
});
