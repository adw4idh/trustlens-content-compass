import { describe, expect, it } from "vitest";
import { getScoreBand } from "./scoring";

describe("demo score bands", () => {
  it("80-100 is Higher Trust", () => expect(getScoreBand(80).label).toBe("Higher Trust"));
  it("60-79 is Moderate Trust", () => {
    expect(getScoreBand(78).label).toBe("Moderate Trust");
    expect(getScoreBand(60).label).toBe("Moderate Trust");
  });
  it("40-59 is Low Confidence", () => expect(getScoreBand(59).label).toBe("Low Confidence"));
  it("0-39 is Very Low Trust", () => expect(getScoreBand(39).label).toBe("Very Low Trust"));
});
