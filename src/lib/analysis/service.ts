import type { AnalysisInput, AnalysisResult } from "./types";

/**
 * Analysis service. Currently returns clearly labelled DEMO data.
 * To connect FastAPI later, set VITE_ANALYSIS_API_URL and POST the input to `${url}/analyze`,
 * returning an AnalysisResult with isDemo=false.
 */
export function validateInput(input: AnalysisInput): string | null {
  if (input.type === "text") {
    const t = input.text?.trim() ?? "";
    if (!t) return "Please paste some content to analyze.";
    if (t.length < 40) return "Please provide at least 40 characters for a meaningful analysis.";
  }
  if (input.type === "url") {
    try {
      const u = new URL(input.url?.trim() ?? "");
      if (!/^https?:$/.test(u.protocol)) throw new Error();
    } catch {
      return "Please enter a valid URL starting with http:// or https://";
    }
  }
  if (input.type === "image" && !input.imageDataUrl) return "Please upload a screenshot image.";
  return null;
}

export async function analyzeContent(input: AnalysisInput): Promise<AnalysisResult> {
  const api = import.meta.env["VITE_ANALYSIS_API_URL"] as string | undefined;
  if (api) {
    const res = await fetch(`${api}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`Analysis service error (${res.status})`);
    return (await res.json()) as AnalysisResult;
  }
  await new Promise((r) => setTimeout(r, 1600));
  return buildDemoResult(input);
}

function buildDemoResult(input: AnalysisInput): AnalysisResult {
  let domain: string | null = null;
  if (input.type === "url" && input.url) {
    try { domain = new URL(input.url).hostname.replace(/^www\./, ""); } catch { /* ignore */ }
  }
  const title =
    input.type === "text"
      ? (input.text ?? "").trim().split(/\s+/).slice(0, 9).join(" ") + "…"
      : input.type === "url"
        ? `Article from ${domain ?? "URL"}`
        : `Screenshot: ${input.imageName ?? "image"}`;

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    isDemo: true,
    title,
    input: { type: input.type, text: input.text?.slice(0, 2000), url: input.url, imageName: input.imageName },
    trustScore: 78,
    sentiment: { positive: 32, negative: 18, neutral: 50 },
    bias: {
      level: "Moderate",
      patterns: ["Emotionally charged adjectives", "Generalised statements", "One-sided framing"],
      explanation:
        "Some wording may lean toward one perspective, e.g. strong adjectives and few opposing viewpoints. This describes language patterns only — it does not determine the author's intentions.",
    },
    claims: [
      { text: "Example claim: a statistic cited in the article.", status: "supported", explanation: "Demo result — verification not connected." },
      { text: "Example claim: a quoted statement attributed to an official.", status: "unverified", explanation: "Demo result — verification not connected." },
      { text: "Example claim: a causal relationship asserted without evidence.", status: "contradicted", explanation: "Demo result — verification not connected." },
    ],
    source: {
      domain,
      reliability: null,
      explanation: domain
        ? "Source reliability unavailable — no reliability database is connected yet."
        : "Source reliability unavailable — no source domain was provided.",
    },
    factors: [
      { label: "Language patterns", impact: "neutral", detail: "Mostly informative tone with some persuasive phrasing." },
      { label: "Sentiment indicators", impact: "positive", detail: "Sentiment is largely neutral, which typically suits factual reporting." },
      { label: "Potentially biased wording", impact: "negative", detail: "A few emotionally loaded terms lowered the score." },
      { label: "Claim verification results", impact: "neutral", detail: "Claims could not be checked — verification service not connected." },
      { label: "Source information availability", impact: input.type === "url" ? "neutral" : "negative", detail: input.type === "url" ? "A domain was provided but not evaluated." : "No source domain was available." },
    ],
    related: [
      { title: "Sample related article A", publisher: "Sample Publisher", summary: "Placeholder summary showing how related coverage will appear.", relevance: 86 },
      { title: "Sample related article B", publisher: "Sample Publisher", summary: "Placeholder summary of an alternative perspective on the topic.", relevance: 71 },
      { title: "Sample related article C", publisher: "Sample Publisher", summary: "Placeholder background explainer on the subject.", relevance: 58 },
    ],
  };
}
