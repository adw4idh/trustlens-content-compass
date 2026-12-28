
import { saveResult } from "./history";
import type { AnalysisInput, AnalysisResult } from "./types";
import { authenticatedFetch } from "@/lib/auth/service";

/**
 * Validates text, URL, or image input.
 * Text and URL analysis use the authenticated backend.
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

      if (!["http:", "https:"].includes(url.protocol)) {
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
  const content =
    input.type === "text"
      ? input.text?.trim() ?? ""
      : input.type === "url"
        ? input.url?.trim() ?? ""
        : "";

  let requestBody: { text?: string; url?: string };

  if (input.type === "text") {
    if (content.length < 10) {
      throw new Error(
        "Please provide at least 10 characters for a meaningful analysis."
      );
    }

    requestBody = { text: content };
  } else if (input.type === "url") {
    try {
      const parsedUrl = new URL(content);

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid URL");
      }
    } catch {
      throw new Error(
        "Please enter a valid article URL starting with http:// or https://"
      );
    }

    requestBody = { url: content };
  } else {
    throw new Error(
      "Screenshot analysis is not implemented yet. Please paste the article text or enter an article URL."
    );
  }

  // Send the user's login token with the analysis request.
  const res = await authenticatedFetch("/analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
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

    if (res.status === 401) {
      throw new Error("Your session may have expired. Please log in again.");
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
      type: input.type,
      text: content,
    },
    trustScore: data.trustScore ?? null,
    sentiment: data.sentiment,
    bias: data.bias
      ? {
          level:
            data.bias.level === "high"
              ? "High"
              : data.bias.level === "moderate"
                ? "Moderate"
                : "Low",
          patterns: (data.bias.indicators ?? []).flatMap(
            (indicator: { type?: string; examples?: string[] }) =>
              indicator.examples ?? []
          ),
          explanation: data.bias.explanation ?? "",
        }
      : null,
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
