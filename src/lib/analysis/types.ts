// Shared analysis contract. Mirrors the JSON a future FastAPI backend should return.
export type InputType = "text" | "url" | "image";

export interface AnalysisInput {
  type: InputType;
  text?: string | undefined;
  url?: string | undefined;
  imageName?: string | undefined;
  imageDataUrl?: string | undefined;
}

export type ClaimStatus = "supported" | "contradicted" | "unverified";

export interface AnalysisResult {
  id: string;
  createdAt: string;
  isDemo: boolean;
  title: string;
  input: Omit<AnalysisInput, "imageDataUrl">;
  trustScore: number;
  sentiment: { positive: number; negative: number; neutral: number };
  bias: { level: "Low" | "Moderate" | "High"; patterns: string[]; explanation: string };
  claims: { text: string; status: ClaimStatus; explanation: string; sourceUrl?: string }[];
  source: { domain: string | null; reliability: number | null; explanation: string };
  factors: { label: string; impact: "positive" | "negative" | "neutral"; detail: string }[];
  related: {
    title: string;
    publisher: string;
    summary: string;
    relevance: number;
    url?: string;
    sourceType?: string;
  }[];
}
