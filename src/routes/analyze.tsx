import { createFileRoute, redirect } from "@tanstack/react-router";
import { ContentInputCard } from "@/components/content-input-card";
import { PageHeader } from "@/components/page-header";
import { getCurrentUser } from "@/lib/auth/service";

export const Route = createFileRoute("/analyze")({
  head: () => ({
    meta: [
      { title: "Analyze Content - TrustLens" },
      {
        name: "description",
        content:
          "Paste text, enter a URL, or upload a screenshot to assess trustworthiness and bias.",
      },
      { property: "og:title", content: "Analyze Content - TrustLens" },
      {
        property: "og:description",
        content: "Assess trustworthiness and bias of online content.",
      },
    ],
  }),

  beforeLoad: async () => {
    // Browser storage is unavailable during server rendering.
    if (typeof window === "undefined") {
      return;
    }

    try {
      await getCurrentUser();
    } catch {
      throw redirect({ to: "/login" });
    }
  },

  component: () => (
    <div>
      <PageHeader
        title="Analyze Content"
        description="Choose an input type: paste text, enter an article link, or upload a screenshot."
      />
      <ContentInputCard />
    </div>
  ),
});
