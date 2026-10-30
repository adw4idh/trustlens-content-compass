
import { saveResult } from "./history";
import type { AnalysisInput, AnalysisResult } from "./types";

/**
 * Validates text, URL, or image input.
 * Text analysis is currently supported by the real backend.
 */
export function validateInput(input: AnalysisInput): string | null {
  if (input.type === "text") {
    const content = input.text?.trim() ?? "";

    if (content.length < 10) {
      return "Please provide at least 10 characters for a meaningful analysis.";
    }
  }

  if (input.type === "url") {
    try {
      const url = new URL(input.url?.trim() ?? "");

      if (!/^https?:$/.test(url.protocol)) {
        throw new Error("Invalid URL");
      }
    } catch {
      return "Please enter a valid URL starting with http:// or https://";
    }
  }

  if (input.type === "image" && !input.imageDataUrl) {
    return "Please upload a screenshot image.";
  }

  return null;
}

export async function analyzeContent(
  input: AnalysisInput
): Promise<AnalysisResult> {
  const api = "http://127.0.0.1:8000";

  if (input.type !== "text") {
    throw new Error(
      "The real backend currently supports text analysis only. URL and image analysis are not implemented yet."
    );
  }

  const content = input.text?.trim() ?? "";

  if (content.length < 10) {
    throw new Error(
      "Please provide at least 10 characters for a meaningful analysis."
    );
  }

  const res = await fetch(`${api}/analyze`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: content }),
  });

  if (!res.ok) {
    let message = `Analysis service error (${res.status})`;

    try {
      const errorData = await res.json();
      if (errorData.detail) {
        message =
          typeof errorData.detail === "string"
            ? errorData.detail
            : message;
      }
    } catch {
      // Keep the default error message.
    }

    throw new Error(message);
  }

  const data = await res.json();

  const result = {
    id: data.id ?? crypto.randomUUID(),
    createdAt: data.createdAt ?? new Date().toISOString(),
    isDemo: false,
    title: data.title ?? content.slice(0, 80),
    input: data.input ?? {
      type: "text",
      text: content,
    },
    trustScore: data.trustScore ?? null,
    sentiment: data.sentiment,
    bias: data.bias ?? null,
    claims: data.claims ?? [],
    source: data.source ?? {
      domain: null,
      reliability: null,
      explanation: "Source reliability has not been assessed.",
    },
    factors: data.factors ?? [],
    related: data.related ?? [],
  } as AnalysisResult;

  // Save the result so the results page can retrieve it.
  saveResult(result);

  return result;
}
