import { createFileRoute, Link } from "@tanstack/react-router";
import { Gauge, Scale, Search, ShieldCheck } from "lucide-react";
import { ContentInputCard } from "@/components/content-input-card";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — TrustLens" },
      { name: "description", content: "Take a closer look at online content, claims, tone, and source reliability." },
      { property: "og:title", content: "TrustLens — See Beyond the Headlines" },
      { property: "og:description", content: "A thoughtful way to evaluate online content." },
    ],
  }),
  component: Dashboard,
});

const features = [
  { icon: Gauge, title: "Trust score", text: "A clear overall indicator" },
  { icon: Scale, title: "Tone and bias", text: "What kind of language is used" },
  { icon: Search, title: "Key claims", text: "The points worth checking" },
  { icon: ShieldCheck, title: "Plain explanations", text: "Why the result looks that way" },
];

function Dashboard() {
  return (
    <div className="space-y-8">
      <section className="border-b border-border pb-7">
        <p className="text-sm font-medium text-indigo">Good to have you here</p>
        <h1 className="mt-2 max-w-2xl text-4xl leading-tight text-navy sm:text-5xl">Take a closer look at what you’re reading.</h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">Paste an article, add a link, or upload a screenshot. TrustLens helps you sort out the claims, tone, and context.</p>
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
