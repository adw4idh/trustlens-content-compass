import { createFileRoute } from "@tanstack/react-router";
import { ContentInputCard } from "@/components/content-input-card";
import { PageHeader } from "@/components/page-header";

export const Route = createFileRoute("/analyze")({
  head: () => ({
    meta: [
      { title: "Analyze Content — TrustLens" },
      { name: "description", content: "Paste text, enter a URL, or upload a screenshot to assess trustworthiness and bias." },
      { property: "og:title", content: "Analyze Content — TrustLens" },
      { property: "og:description", content: "Assess trustworthiness and bias of online content." },
    ],
  }),
  component: () => (
    <div>
      <PageHeader title="Analyze Content" description="Choose an input type: paste text, enter an article link, or upload a screenshot." />
      <ContentInputCard />
    </div>
  ),
});
