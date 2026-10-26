import { getScoreBand } from "@/lib/analysis/scoring";

const toneVar = { success: "var(--success)", primary: "var(--indigo)", warning: "var(--warning)", destructive: "var(--destructive)" };

export function ScoreRing({ score }: { score: number }) {
  const band = getScoreBand(score);
  const r = 70, c = 2 * Math.PI * r;
  return (
    <div className="relative h-48 w-48">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
        <circle cx="80" cy="80" r={r} fill="none" stroke="var(--muted)" strokeWidth="14" />
        <circle cx="80" cy="80" r={r} fill="none" stroke={toneVar[band.tone]} strokeWidth="14" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-5xl font-bold text-navy">{score}</span>
        <span className="text-sm text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}
