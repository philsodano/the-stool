import { describe, expect, it } from "vitest";
import { matchesSearch } from "./derive";

describe("matchesSearch", () => {
  it("matches every word, in any order", () => {
    expect(matchesSearch("Grotto Pizza happy hour Bud Light drafts", "happy hour")).toBe(true);
    expect(matchesSearch("Grotto Pizza happy hour", "hour grotto")).toBe(true);
    expect(matchesSearch("Grotto Pizza happy hour", "happy wings")).toBe(false);
  });
  it("uses synonyms and plurals", () => {
    expect(matchesSearch("$4 drafts", "beer")).toBe(true);
    expect(matchesSearch("Quizzo night", "trivia")).toBe(true);
    expect(matchesSearch("Boneless wing basket", "wings")).toBe(true);
  });
  it("an empty query matches everything", () => {
    expect(matchesSearch("anything", "  ")).toBe(true);
  });
});
