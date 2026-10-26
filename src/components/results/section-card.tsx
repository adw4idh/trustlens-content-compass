import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function SectionCard({ icon: Icon, title, badge, children, className = "" }: { icon: LucideIcon; title: string; badge?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`break-inside-avoid rounded-2xl border bg-card p-5 shadow-card sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className="h-4 w-4" /></div>
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        {badge}
      </div>
      {children}
    </section>
  );
}
