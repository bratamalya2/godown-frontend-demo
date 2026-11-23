import {
  Ban,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import type { PurchaseDisplayStatus, SaleDisplayStatus } from "@/lib/domain/selectors";
import type { MovementType, StockStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export type Tone = "success" | "warning" | "danger" | "info" | "neutral" | "brand";

const toneClass: Record<Tone, string> = {
  success: "text-success bg-success-bg",
  warning: "text-warning bg-warning-bg",
  danger: "text-danger bg-danger-bg",
  info: "text-info bg-info-bg",
  neutral: "text-neutral bg-neutral-bg",
  brand: "text-brand-700 bg-brand-50",
};

interface BadgeProps {
  tone?: Tone;
  icon?: LucideIcon;
  dot?: boolean;
  children: ReactNode;
  className?: string;
  title?: string;
}

export function Badge({ tone = "neutral", icon: Icon, dot, children, className, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[12px] font-medium",
        toneClass[tone],
        className,
      )}
    >
      {Icon ? <Icon className="size-3" strokeWidth={1.75} aria-hidden /> : null}
      {dot && !Icon ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}

interface StatusConfig {
  label: string;
  short?: string;
  tone: Tone;
  icon?: LucideIcon;
  dot?: boolean;
}

export const STOCK_STATUS: Record<StockStatus, StatusConfig> = {
  in: { label: "In stock", short: "In", tone: "success", icon: CircleCheck },
  low: { label: "Low stock", short: "Low", tone: "warning", icon: TriangleAlert },
  out: { label: "Out of stock", short: "Out", tone: "danger", icon: CircleX },
};

export const SALE_STATUS: Record<SaleDisplayStatus, StatusConfig> = {
  draft: { label: "Draft", tone: "neutral", dot: true },
  invoiced: { label: "Invoiced", tone: "info", dot: true },
  overdue: { label: "Overdue", tone: "danger", icon: CircleAlert },
  paid: { label: "Paid", tone: "success", icon: CircleCheck },
  cancelled: { label: "Cancelled", tone: "neutral", icon: Ban },
};

export const PO_STATUS: Record<PurchaseDisplayStatus, StatusConfig> = {
  pending: { label: "Pending", tone: "warning", dot: true },
  late: { label: "Late", tone: "danger", icon: Clock },
  received: { label: "Received", tone: "success", icon: CircleCheck },
  cancelled: { label: "Cancelled", tone: "neutral", icon: Ban },
};

export const MOVEMENT_TYPE: Record<MovementType, StatusConfig> = {
  PURCHASE_IN: { label: "Purchase in", short: "Purchase", tone: "success" },
  SALE_OUT: { label: "Sale", tone: "info" },
  SALE_REVERSAL: { label: "Sale reversed", short: "Reversal", tone: "info" },
  TRANSFER_OUT: { label: "Transfer out", short: "Transfer", tone: "neutral" },
  TRANSFER_IN: { label: "Transfer in", short: "Transfer", tone: "neutral" },
  ADJUSTMENT: { label: "Adjustment", tone: "warning" },
  OPENING: { label: "Opening", tone: "neutral" },
};

export function StatusBadge({
  config,
  short,
  className,
}: {
  config: StatusConfig;
  short?: boolean;
  className?: string;
}) {
  return (
    <Badge tone={config.tone} icon={config.icon} dot={config.dot} className={className}>
      {short && config.short ? config.short : config.label}
    </Badge>
  );
}

export function StockBadge({ status, short }: { status: StockStatus; short?: boolean }) {
  return <StatusBadge config={STOCK_STATUS[status]} short={short} />;
}

export function SaleBadge({ status }: { status: SaleDisplayStatus }) {
  return <StatusBadge config={SALE_STATUS[status]} />;
}

export function POBadge({ status }: { status: PurchaseDisplayStatus }) {
  return <StatusBadge config={PO_STATUS[status]} />;
}
