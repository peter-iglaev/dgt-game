import { describe, expect, it } from "vitest";
import { isMistake, review } from "./srs";
import { binomCdf, readiness } from "./readiness";

describe("srs", () => {
  it("moves up on correct and resets on wrong", () => {
    let c = review(undefined, true, 0);
    expect(c.box).toBe(1);
    c = review(c, true, 0);
    expect(c.box).toBe(2);
    c = review(c, false, 0);
    expect(c.box).toBe(0);
    expect(c.due).toBe(10 * 60 * 1000);
  });

  it("keeps a card in mistakes until two right in a row", () => {
    let c = review(undefined, false, 0);
    expect(isMistake(c)).toBe(true);
    c = review(c, true, 0);
    expect(isMistake(c)).toBe(true);
    c = review(c, true, 0);
    expect(isMistake(c)).toBe(false);
  });
});

describe("readiness", () => {
  it("binomial cdf is sane", () => {
    expect(binomCdf(30, 0, 3)).toBeCloseTo(1);
    expect(binomCdf(30, 1, 3)).toBeCloseTo(0);
    expect(binomCdf(30, 0.1, 3)).toBeCloseTo(0.647, 2);
  });

  it("is low for an unseen pool", () => {
    expect(readiness(["a", "b"], {})).toBeLessThan(0.01);
  });
});
