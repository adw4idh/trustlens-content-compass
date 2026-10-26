import type { AnalysisResult } from "./types";

const KEY = "trustlens.history.v1";

export function getHistory(): AnalysisResult[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { return []; }
}
export function saveResult(r: AnalysisResult) {
  localStorage.setItem(KEY, JSON.stringify([r, ...getHistory()].slice(0, 50)));
}
export function getResult(id: string) {
  return getHistory().find((r) => r.id === id) ?? null;
}
export function clearHistory() {
  localStorage.removeItem(KEY);
}
