"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-su-primary/10 text-su-primary focus:ring-su-primary/40",
        success:
          "border-transparent bg-su-success/10 text-su-success focus:ring-su-success/40",
        warning:
          "border-transparent bg-su-warning/10 text-su-warning focus:ring-su-warning/40",
        muted:
          "border-transparent bg-su-bgsoft text-su-muted focus:ring-su-accent/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };




