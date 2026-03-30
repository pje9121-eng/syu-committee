import type { ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface SummaryStatusCardProps {
  icon: ComponentType<{ className?: string }>;
  title: string;
  primary: string;
  secondary: string;
  caption: string;
  badge: string;
  className?: string;
}

export function SummaryStatusCard({
  icon: Icon,
  title,
  primary,
  secondary,
  caption,
  badge,
  className,
}: SummaryStatusCardProps) {
  return (
    <div
      className={cn(
        "h-full rounded-2xl border border-su-border/70 bg-white/90 p-4 shadow-sm",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-su-neutral">
          <Icon className="h-4 w-4 text-su-primary" />
          {title}
        </div>
        <Badge variant="muted">{badge}</Badge>
      </div>
      <p className="mt-3 text-2xl font-semibold text-su-neutral">{primary}</p>
      <p className="mt-1 text-xs text-su-muted">{secondary}</p>
      <p className="mt-3 text-[11px] text-su-muted">{caption}</p>
    </div>
  );
}

