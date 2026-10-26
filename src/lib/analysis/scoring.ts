// Demonstration scoring bands — replace when a real scoring model is connected.
export const SCORE_BANDS = [
  { min: 80, label: "Higher Trust", tone: "success" },
  { min: 60, label: "Moderate Trust", tone: "primary" },
  { min: 40, label: "Low Confidence", tone: "warning" },
  { min: 0, label: "Very Low Trust", tone: "destructive" },
] as const;

export function getScoreBand(score: number) {
  const s = Math.max(0, Math.min(100, score));
  return SCORE_BANDS.find((b) => s >= b.min)!;
}
