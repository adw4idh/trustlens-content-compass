import { createFileRoute, Link } from "@tanstack/react-router";
import { Gauge, Scale, Search, ShieldCheck } from "lucide-react";
import { ContentInputCard } from "@/components/content-input-card";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — TrustLens" },
      { name: "description", content: "Analyze online content to understand its trustworthiness, sentiment, and potential bias." },
      { property: "og:title", content: "TrustLens — See Beyond the Headlines" },
      { property: "og:description", content: "AI-driven content trustworthiness and bias assessment." },
    ],
  }),
  component: Dashboard,
});

const features = [
  { icon: Gauge, title: "Trust Score", text: "A single 0–100 indicator" },
  { icon: Scale, title: "Bias & Sentiment", text: "Language pattern insights" },
  { icon: Search, title: "Claim Checks", text: "Extracted key claims" },
  { icon: ShieldCheck, title: "Explainable", text: "See why a result was given" },
];

function Dashboard() {
  return (
    <div className="space-y-8">
      <section className="rounded-2xl bg-soft p-6 sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo">See Beyond the Headlines.</p>
        <h1 className="mt-2 text-3xl font-semibold text-navy sm:text-4xl">Welcome to TrustLens</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">Analyze online content to understand its trustworthiness, sentiment, and potential bias.</p>
      </section>
      <ContentInputCard />
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className="rounded-xl border bg-card p-4 shadow-card">
            <f.icon className="h-5 w-5 text-indigo" />
            <div className="mt-2 font-semibold">{f.title}</div>
            <div className="text-sm text-muted-foreground">{f.text}</div>
          </div>
        ))}
      </section>
      <p className="text-sm text-muted-foreground">
        Looking for past results? Open <Link to="/history" className="font-medium text-primary underline-offset-4 hover:underline">Analysis History</Link>.
      </p>
    </div>
  );
}
