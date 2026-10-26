import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Trash2, Inbox, Eye, FileText, Link2, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PageHeader } from "@/components/page-header";
import { clearHistory, getHistory } from "@/lib/analysis/history";
import { getScoreBand } from "@/lib/analysis/scoring";
import type { AnalysisResult } from "@/lib/analysis/types";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Analysis History — TrustLens" },
      { name: "description", content: "Review your past TrustLens content analyses." },
      { property: "og:title", content: "Analysis History — TrustLens" },
      { property: "og:description", content: "Review your past TrustLens content analyses." },
    ],
  }),
  component: HistoryPage,
});

const typeIcon = { text: FileText, url: Link2, image: ImageIcon };

function HistoryPage() {
  const [items, setItems] = useState<AnalysisResult[] | null>(null);
  useEffect(() => setItems(getHistory()), []);

  return (
    <div>
      <PageHeader
        title="Analysis History"
        description="Demo history is stored only in this browser (local storage) and is not synced anywhere."
        actions={items && items.length > 0 && (
          <AlertDialog>
            <AlertDialogTrigger asChild><Button variant="outline"><Trash2 className="mr-1 h-4 w-4" />Clear history</Button></AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all history?</AlertDialogTitle>
                <AlertDialogDescription>This permanently removes all saved analyses from this browser.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => { clearHistory(); setItems([]); toast.success("History cleared"); }}>Clear history</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      />
      <div className="rounded-2xl border bg-card shadow-card">
        {items === null ? (
          <div className="p-10 text-center text-muted-foreground">Loading…</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center p-12 text-center">
            <Inbox className="h-10 w-10 text-muted-foreground" />
            <h2 className="mt-3 font-semibold">No analyses yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">Your analyzed content will appear here.</p>
            <Button asChild className="mt-4 bg-brand"><Link to="/analyze">Analyze Content</Link></Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title / input</TableHead>
                <TableHead className="hidden sm:table-cell">Date analyzed</TableHead>
                <TableHead>Trust score</TableHead>
                <TableHead className="hidden md:table-cell">Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((r) => {
                const Icon = typeIcon[r.input.type];
                return (
                  <TableRow key={r.id}>
                    <TableCell className="max-w-[220px]">
                      <div className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0 text-indigo" /><span className="truncate">{r.title}</span></div>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell text-muted-foreground">{new Date(r.createdAt).toLocaleString()}</TableCell>
                    <TableCell><span className="font-semibold">{r.trustScore}</span><span className="hidden text-xs text-muted-foreground lg:inline"> · {getScoreBand(r.trustScore).label}</span></TableCell>
                    <TableCell className="hidden md:table-cell"><span className="rounded-full bg-warning/15 px-2 py-0.5 text-xs">{r.isDemo ? "Completed (demo)" : "Completed"}</span></TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" asChild><Link to="/results/$id" params={{ id: r.id }}><Eye className="mr-1 h-4 w-4" />View Results</Link></Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
