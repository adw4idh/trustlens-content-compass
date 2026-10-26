import { createFileRoute } from "@tanstack/react-router";
import { Brain, Smile, Scale, ListChecks, Globe, Gauge, Lightbulb, Newspaper, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About the Project — TrustLens" },
      { name: "description", content: "TrustLens is an academic project assessing online content with AI and NLP techniques." },
      { property: "og:title", content: "About TrustLens" },
      { property: "og:description", content: "An academic AI/NLP project for content trustworthiness and bias assessment." },
    ],
  }),
  component: About,
});

const components = [
  { icon: Brain, title: "RoBERTa-based contextual text analysis", text: "Transformer model to understand context and meaning." },
  { icon: Smile, title: "Sentiment analysis", text: "Positive, negative and neutral tone distribution." },
  { icon: Scale, title: "Bias detection", text: "Identifies potentially loaded or one-sided language." },
  { icon: ListChecks, title: "Claim extraction and verification", text: "Pulls key claims and checks them against sources." },
  { icon: Globe, title: "Source reliability assessment", text: "Evaluates available evidence about the publisher." },
  { icon: Gauge, title: "Trust score generation", text: "Combines signals into a 0–100 score." },
  { icon: Lightbulb, title: "Explainable AI", text: "Shows which factors influenced the result." },
  { icon: Newspaper, title: "Retrieval and ranking of related trusted sources", text: "Finds and ranks related coverage." },
];

function About() {
  return (
    <div>
      <PageHeader title="About the Project" description="TrustLens is an academic project that aims to assess online content using AI and Natural Language Processing techniques." />
      <div className="mb-6 flex gap-3 rounded-2xl bg-soft p-5">
        <GraduationCap className="h-6 w-6 shrink-0 text-indigo" />
        <p className="text-sm">The platform is intended to <strong>support</strong> users in evaluating information — not to replace independent judgment or authoritative fact-checking. The current build uses demonstration data until the Python backend is connected.</p>
      </div>
      <h2 className="mb-3 text-lg font-semibold">Proposed components</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {components.map((c) => (
          <div key={c.title} className="flex gap-3 rounded-xl border bg-card p-4 shadow-card">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground"><c.icon className="h-4 w-4" /></div>
            <div><div className="font-semibold">{c.title}</div><div className="text-sm text-muted-foreground">{c.text}</div></div>
          </div>
        ))}
      </div>
    </div>
  );
}
