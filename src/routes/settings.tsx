import { createFileRoute } from "@tanstack/react-router";
import { Server, Database } from "lucide-react";
import { PageHeader } from "@/components/page-header";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — TrustLens" },
      { name: "description", content: "TrustLens configuration and analysis backend status." },
      { property: "og:title", content: "Settings — TrustLens" },
      { property: "og:description", content: "TrustLens configuration and backend status." },
    ],
  }),
  component: Settings,
});

function Settings() {
  const api = import.meta.env["VITE_ANALYSIS_API_URL"] as string | undefined;
  return (
    <div>
      <PageHeader title="Settings" description="Configuration and connection status." />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <div className="flex items-center gap-2 font-semibold"><Server className="h-4 w-4 text-indigo" />Analysis backend</div>
          <p className="mt-2 text-sm text-muted-foreground">
            {api ? `Connected to ${api}` : "Not connected — using demonstration data. A FastAPI service can be connected later."}
          </p>
          <span className={`mt-3 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${api ? "bg-success/15 text-success" : "bg-warning/15"}`}>{api ? "Live" : "Demo mode"}</span>
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-card">
          <div className="flex items-center gap-2 font-semibold"><Database className="h-4 w-4 text-indigo" />Data storage</div>
          <p className="mt-2 text-sm text-muted-foreground">Analysis history is kept in this browser's local storage. Clear it anytime from Analysis History.</p>
        </div>
      </div>
    </div>
  );
}
