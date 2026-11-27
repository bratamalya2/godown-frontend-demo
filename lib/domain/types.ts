/**
 * Godown domain model. See Business.md §1.
 * Dates are stored as ISO strings so state is JSON-serialisable (persisted to localStorage).
 */

export type ID = string;
export type ISODate = string;

export type Unit = "pcs" | "box" | "set";
export type Category = "Cookware" | "Storage" | "Appliances" | "Tableware" | "Cleaning";
/** Fixed order (Design.md §8.2) — stacked bars and legends always draw categories in this order. */
export const CATEGORIES: Category[] = ["Cookware", "Appliances", "Storage", "Tableware", "Cleaning"];

export interface Item {
  id: ID;
  sku: string;
  name: string;
  category: Category;
  unit: Unit;
  costPrice: number;
  sellPrice: number;
  /** The reorder point (Business.md §1). The UI calls it "reorder point". */
  minLevel: number;
  /** Buffer used when explaining / suggesting the reorder point; defaults to ceil(rate × 2). */
  safetyStock?: number;
  preferredSupplierId: ID;
}

export interface Godown {
  id: ID;
  code: string;
  name: string;
  city: string;
  /** e.g. "Main godown", "City godown" */
  label: string;
  /** Badge text: "Main" | "City" */
  kind: string;
  /** e.g. "Thane district" */
  region: string;
  /** Space in units (Business.md §7.4 — space used = units ÷ capacity) */
  capacityUnits: number;
  inCharge: string;
}

export interface Customer {
  id: ID;
  name: string;
  contact: string;
  phone: string;
  city: string;
  gstin: string;
  creditDays: number;
}

export interface Supplier {
  id: ID;
  name: string;
  contact: string;
  phone: string;
  city: string;
  gstin: string;
  leadTimeDays: number;
}

export type MovementType =
  | "PURCHASE_IN"
  | "SALE_OUT"
  | "SALE_REVERSAL"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "ADJUSTMENT"
  | "OPENING";

export type RefType = "PO" | "SO" | "TR" | "ADJ" | "OPENING";

export interface DocRef {
  type: RefType;
  id: ID;
}

export interface StockMovement {
  id: ID;
  itemId: ID;
  godownId: ID;
  type: MovementType;
  /** signed */
  qty: number;
  balanceAfter: number;
  refType: RefType;
  refId: ID;
  note: string;
  at: ISODate;
}

export type PurchaseStatus = "pending" | "received" | "cancelled";

export interface PurchaseLine {
  itemId: ID;
  qty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: ID;
  supplierId: ID;
  godownId: ID;
  lines: PurchaseLine[];
  status: PurchaseStatus;
  orderDate: ISODate;
  expectedDate: ISODate;
  receivedAt?: ISODate;
  cancelledAt?: ISODate;
  createdAt: ISODate;
  createdBy: string;
  note?: string;
}

export type SaleStatus = "draft" | "invoiced" | "paid" | "cancelled";

export interface SaleLine {
  itemId: ID;
  qty: number;
  unitPrice: number;
}

export interface SalesOrder {
  id: ID;
  customerId: ID;
  godownId: ID;
  lines: SaleLine[];
  status: SaleStatus;
  orderDate: ISODate;
  createdAt: ISODate;
  invoicedAt?: ISODate;
  dueDate?: ISODate;
  paidAt?: ISODate;
  cancelledAt?: ISODate;
  /** Whether cancelling returned stock (cancelled after invoicing). */
  stockReturned?: boolean;
  customerRef?: string;
  notes?: string;
}

export interface Transfer {
  id: ID;
  itemId: ID;
  fromGodownId: ID;
  toGodownId: ID;
  qty: number;
  at: ISODate;
  note: string;
}

export type AdjustmentReason = "Damaged" | "Count correction" | "Lost" | "Found" | "Other";
export const ADJUSTMENT_REASONS: AdjustmentReason[] = [
  "Damaged",
  "Count correction",
  "Lost",
  "Found",
  "Other",
];

export type ActivityKind =
  | "po_created"
  | "po_received"
  | "po_cancelled"
  | "so_created"
  | "so_invoiced"
  | "so_paid"
  | "so_cancelled"
  | "transfer"
  | "adjustment"
  | "item_low"
  | "item_created";

export interface Activity {
  id: ID;
  kind: ActivityKind;
  /** Plain-text message; `refId` (if any) is rendered as a link by the UI. */
  message: string;
  refType?: RefType | "ITEM";
  refId?: ID;
  /** Optional amount or signed qty highlighted in the feed */
  amount?: number;
  delta?: number;
  at: ISODate;
}

export interface Counters {
  po: number;
  so: number;
  tr: number;
  mv: number;
  act: number;
  item: number;
  adj: number;
}

export interface InventoryState {
  items: Record<ID, Item>;
  godowns: Record<ID, Godown>;
  customers: Record<ID, Customer>;
  suppliers: Record<ID, Supplier>;
  /** stock[itemId][godownId] = qty */
  stock: Record<ID, Record<ID, number>>;
  /** append-only, oldest first */
  movements: StockMovement[];
  purchases: Record<ID, PurchaseOrder>;
  sales: Record<ID, SalesOrder>;
  transfers: Record<ID, Transfer>;
  /** oldest first */
  activity: Activity[];
  counters: Counters;
}

/** Quantity-only status used by domain rules (reorder-point crossing). */
export type StockStatus = "in" | "low" | "out";

/** Item health (Business.md §7.2), checked in order: Out → Low → Overstock → Healthy. */
export type HealthStatus = "out" | "low" | "overstock" | "healthy";

export type AbcClass = "A" | "B" | "C";
