import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import {
  ArrowLeft,
  Printer,
  RotateCcw,
  Smile,
  Scale,
  ListChecks,
  Globe,
  Lightbulb,
  Newspaper,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ExternalLink,
  Loader2,
  FileQuestion,
  Gauge,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader, DemoBadge } from "@/components/page-header";
import { ScoreRing } from "@/components/results/score-ring";
import { SectionCard } from "@/components/results/section-card";
import { getResult } from "@/lib/analysis/history";
import { SCORE_BANDS, getScoreBand } from "@/lib/analysis/scoring";
import type { AnalysisResult, ClaimStatus } from "@/lib/analysis/types";

export const Route = createFileRoute("/results/$id")({
  head: () => ({
    meta: [
      { title: "Analysis Results â€” TrustLens" },
      {
        name: "description",
        content:
          "Trust score, sentiment, bias, claims and source reliability for analyzed content.",
      },
      { property: "og:title", content: "Analysis Results â€” TrustLens" },
      {
        property: "og:description",
        content: "Explainable trustworthiness assessment of online content.",
      },
    ],
  }),
  component: ResultsPage,
});

const claimMeta: Record<
  ClaimStatus,
  { label: string; icon: typeof CheckCircle2; cls: string }
> = {
  supported: {
    label: "Supported",
    icon: CheckCircle2,
    cls: "text-success bg-success/10",
  },
  contradicted: {
    label: "Contradicted",
    icon: XCircle,
    cls: "text-destructive bg-destructive/10",
  },
  unverified: {
    label: "Unverified",
    icon: HelpCircle,
    cls: "text-muted-foreground bg-muted",
  },
};

function ResultsPage() {
  const { id } = Route.useParams();

  const [result, setResult] = useState<
    AnalysisResult | null | undefined
  >(undefined);

  useEffect(() => {
    setResult(getResult(id));
  }, [id]);

  if (result === undefined) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Loading resultsâ€¦
      </div>
    );
  }

  if (result === null) {
    return (
      <div className="mx-auto max-w-md py-20 text-center">
        <FileQuestion className="mx-auto h-10 w-10 text-muted-foreground" />

        <h1 className="mt-3 text-xl font-semibold">
          Result not found
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          This analysis isn't stored in this browser. It may have been
          cleared.
        </p>

        <Button asChild className="mt-5">
          <Link to="/">Back to Dashboard</Link>
        </Button>
      </div>
    );
  }

  // Check whether a real trust score is available.
  const hasTrustScore = result.trustScore != null;

  // Only calculate the score band when a score exists.
  const band = hasTrustScore
    ? getScoreBand(result.trustScore)
    : null;

  // Handle unavailable bias information safely.
  const bias = result.bias;

  // Protect the page if optional result arrays are missing.
  const claims = result.claims ?? [];
  const factors = result.factors ?? [];
  const related = result.related ?? [];

  const sentimentData = [
    {
      name: "Positive",
      value: result.sentiment?.positive ?? 0,
      color: "var(--chart-1)",
    },
    {
      name: "Negative",
      value: result.sentiment?.negative ?? 0,
      color: "var(--chart-2)",
    },
    {
      name: "Neutral",
      value: result.sentiment?.neutral ?? 0,
      color: "var(--chart-3)",
    },
  ];

  const demo = result.isDemo ? <DemoBadge /> : null;

  return (
    <div>
      <PageHeader
        title="Analysis Results"
        description={result.title}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/">
                <ArrowLeft className="mr-1 h-4 w-4" />
                Dashboard
              </Link>
            </Button>

            <Button
              variant="outline"
              onClick={() => window.print()}
            >
              <Printer className="mr-1 h-4 w-4" />
              Print / Save PDF
            </Button>

            <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90">
              <Link to="/analyze">
                <RotateCcw className="mr-1 h-4 w-4" />
                Analyze another
              </Link>
            </Button>
          </>
        }
      />

      {result.isDemo && (
        <div className="mb-6 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
          <strong>Demonstration result.</strong> The AI models
          (RoBERTa, fact-checking, source verification) are not
          connected yet. All values below are illustrative and not a
          real assessment of your content.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Overall Trust Score */}
        <SectionCard
          icon={Gauge}
          title="Overall Trust Score"
          badge={demo}
          className="lg:col-span-1"
        >
          <div className="flex flex-col items-center">
            {hasTrustScore ? (
              <>
                <ScoreRing score={result.trustScore} />

                <div className="mt-3 text-lg font-semibold">
                  {band?.label ?? "Score unavailable"}
                </div>

                <div className="mt-4 w-full space-y-1 text-xs text-muted-foreground">
                  <div className="font-medium text-foreground">
                    Demonstration scoring rules
                  </div>

                  {SCORE_BANDS.map((b, i) => (
                    <div
                      key={b.label}
                      className={`flex justify-between ${
                        b.label === band?.label
                          ? "font-semibold text-foreground"
                          : ""
                      }`}
                    >
                      <span>
                        {b.min}â€“
                        {i === 0
                          ? 100
                          : SCORE_BANDS[i - 1]!.min - 1}
                      </span>

                      <span>{b.label}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-8 text-center">
                <Gauge className="mx-auto h-10 w-10 text-muted-foreground" />

                <p className="mt-3 text-lg font-semibold">
                  Trust score unavailable
                </p>

                <p className="mt-2 text-sm text-muted-foreground">
                  Trust scoring has not been implemented yet.
                </p>
              </div>
            )}
          </div>
        </SectionCard>

        {/* Sentiment Analysis */}
        <SectionCard
          icon={Smile}
          title="Sentiment Analysis"
          badge={demo}
          className="lg:col-span-2"
        >
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sentimentData}
                layout="vertical"
                margin={{ left: 10, right: 30 }}
              >
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fontSize: 12 }}
                />

                <YAxis
                  type="category"
                  dataKey="name"
                  width={70}
                  tick={{ fontSize: 13 }}
                />

                <Tooltip formatter={(v) => `${v}%`} />

                <Bar
                  dataKey="value"
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                >
                  {sentimentData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            {sentimentData.map((d) => (
              <div
                key={d.name}
                className="rounded-lg bg-muted p-2"
              >
                <div className="font-display text-xl font-semibold">
                  {d.value}%
                </div>

                <div className="text-xs text-muted-foreground">
                  {d.name}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Bias Detection */}
        <SectionCard
          icon={Scale}
          title="Bias Detection"
          badge={demo}
          className="lg:col-span-1"
        >
          <div className="text-sm text-muted-foreground">
            Potential bias level
          </div>

          <div className="font-display text-2xl font-semibold text-indigo">
            {bias?.level ?? "Not assessed"}
          </div>

          <div className="mt-4 text-sm font-medium">
            Detected language patterns
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {(bias?.patterns ?? []).length > 0 ? (
              bias!.patterns.map((p) => (
                <span
                  key={p}
                  className="rounded-full bg-accent px-3 py-1 text-xs text-accent-foreground"
                >
                  {p}
                </span>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No patterns available.
              </p>
            )}
          </div>

          <p className="mt-4 text-sm text-muted-foreground">
            {bias?.explanation ??
              "Bias detection has not been implemented yet. No bias assessment has been performed."}
          </p>
        </SectionCard>

        {/* Claim Verification */}
        <SectionCard
          icon={ListChecks}
          title="Claim Verification"
          badge={
            result.isDemo ? (
              <DemoBadge>
                Demo result â€” verification not connected
              </DemoBadge>
            ) : null
          }
          className="lg:col-span-2"
        >
          {claims.length > 0 ? (
            <ul className="space-y-3">
              {claims.map((c, i) => {
                const m = claimMeta[c.status] ?? claimMeta.unverified;
                const StatusIcon = m.icon;

                return (
                  <li
                    key={i}
                    className="rounded-xl border p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-medium">{c.text}</p>

                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${m.cls}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" />
                        {m.label}
                      </span>
                    </div>

                    <p className="mt-1 text-sm text-muted-foreground">
                      {c.explanation}
                    </p>

                    {c.sourceUrl && (
                      <a
                        href={c.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        Reference
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Claim verification has not been implemented yet. No
              claims have been verified against external sources.
            </p>
          )}
        </SectionCard>

        {/* Source Reliability */}
        <SectionCard
          icon={Globe}
          title="Source Reliability"
          className="lg:col-span-1"
        >
          <div className="text-sm text-muted-foreground">
            Source / domain
          </div>

          <div className="font-medium">
            {result.source?.domain ?? "Not provided"}
          </div>

          <div className="mt-4 text-sm text-muted-foreground">
            Reliability
          </div>

          {result.source?.reliability == null ? (
            <div className="font-medium">
              Source reliability unavailable
            </div>
          ) : (
            <div className="font-display text-2xl font-semibold">
              {result.source.reliability}/100
            </div>
          )}

          <p className="mt-3 text-sm text-muted-foreground">
            {result.source?.explanation ??
              "Source reliability has not been evaluated."}
          </p>
        </SectionCard>

        {/* Explanation */}
        <SectionCard
          icon={Lightbulb}
          title="Why this result?"
          badge={
            result.isDemo ? (
              <DemoBadge>Illustrative explanation</DemoBadge>
            ) : null
          }
          className="lg:col-span-2"
        >
          {factors.length > 0 ? (
            <ul className="divide-y">
              {factors.map((f) => (
                <li
                  key={f.label}
                  className="flex gap-3 py-3"
                >
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      f.impact === "positive"
                        ? "bg-success"
                        : f.impact === "negative"
                          ? "bg-destructive"
                          : "bg-muted-foreground"
                    }`}
                  />

                  <div>
                    <div className="font-medium">{f.label}</div>

                    <div className="text-sm text-muted-foreground">
                      {f.detail}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Detailed trust-score explanations are not available
              because trust scoring has not been implemented yet.
            </p>
          )}
        </SectionCard>

        {/* Related Sources */}
        <SectionCard
          icon={Newspaper}
          title="Related Trusted Sources"
          badge={
            result.isDemo ? (
              <DemoBadge>Sample data</DemoBadge>
            ) : null
          }
          className="lg:col-span-3"
        >
          {related.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-3">
              {related.map((a) => (
                <div
                  key={a.title}
                  className="flex flex-col rounded-xl border p-4"
                >
                  <div className="text-xs font-medium uppercase tracking-wide text-indigo">
                    {a.publisher}
                  </div>

                  <div className="mt-1 font-semibold">
                    {a.title}
                  </div>

                  <p className="mt-1 flex-1 text-sm text-muted-foreground">
                    {a.summary}
                  </p>

                  <div className="mt-3 text-xs text-muted-foreground">
                    {["fact_check", "factcheck", "google_fact_check", "google fact check"].includes(
                      (a.sourceType ?? "").toLowerCase()
                    ) ? (
                      <span>
                        Published fact-check — examine the original review,
                        its verdict, and supporting evidence.
                      </span>
                    ) : ["news", "gdelt"].includes(
                      (a.sourceType ?? "").toLowerCase()
                    ) ? (
                      <span>
                        Related news coverage — useful for context,
                        but not independent proof of the claim.
                      </span>
                    ) : [
                        "research",
                        "crossref",
                        "europe_pmc",
                        "europe pmc",
                        "scholarly_article",
                        "biomedical_research",
                      ].includes((a.sourceType ?? "").toLowerCase()) ? (
                      <span>
                        Research reference — examine the findings
                        and their relevance to the claim.
                      </span>
                    ) : (a.sourceType ?? "").toLowerCase() === "supplementary_reference" ? (
                      <span>
                        Supplementary reference — not a fact-check
                        or proof of the claim.
                      </span>
                    ) : (
                      <span>
                        Related source — assess its relevance and evidence
                        before drawing a conclusion.
                      </span>
                    )}
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Relevance</span>
                      <span>{a.relevance}%</span>
                    </div>

                    <div className="mt-1 h-1.5 rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-cyan"
                        style={{
                          width: `${a.relevance}%`,
                        }}
                      />
                    </div>
                  </div>

                  {a.url ? (
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                    >
                      Open Article
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="mt-3 text-sm text-muted-foreground">
                      Link unavailable
                    </span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No related sources are available. Source retrieval has
              not been implemented yet.
            </p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
