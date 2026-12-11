import { describe, expect, it } from "vitest";
import { speedSanction } from "./rules";

describe("Annex IV speed sanctions", () => {
  it("limit 50", () => {
    expect(speedSanction(50, 50).points).toBe(0);
    expect(speedSanction(50, 60)).toEqual({ fine: 100, points: 0, label: "grave" });
    expect(speedSanction(50, 70).fine).toBe(100);
    expect(speedSanction(50, 71)).toEqual({ fine: 300, points: 2, label: "grave" });
    expect(speedSanction(50, 85)).toEqual({ fine: 400, points: 4, label: "grave" });
    expect(speedSanction(50, 95)).toEqual({ fine: 500, points: 6, label: "grave" });
    expect(speedSanction(50, 101)).toEqual({ fine: 600, points: 6, label: "muy grave" });
  });

  it("limit 120", () => {
    expect(speedSanction(120, 150).points).toBe(0);
    expect(speedSanction(120, 151).points).toBe(2);
    expect(speedSanction(120, 175).points).toBe(4);
    expect(speedSanction(120, 185).points).toBe(6);
    expect(speedSanction(120, 191).label).toBe("muy grave");
  });

  it("limit 30 and 90", () => {
    expect(speedSanction(30, 51).points).toBe(2);
    expect(speedSanction(90, 121).points).toBe(2);
    expect(speedSanction(90, 161).label).toBe("muy grave");
  });
});
