/**
 * Deterministic sample data (Business.md §9).
 *
 * Every number a reviewer sees in the mockups is pinned here: the 24 items and their
 * per-godown stock, PO-2041/2042/2043, SO-1071…SO-1088, TR-0312, the Tawa's history.
 *
 * How it stays honest: documents are replayed through the real domain functions
 * (createPurchase, receivePurchase, createSale, invoiceSale, transferStock, …), so every
 * movement, balance and activity entry is genuine. OPENING movements are computed
 * backwards — desired current stock minus the net of all later movements — so the
 * replay lands exactly on today's stock (1,186 units, ₹18,42,650 at cost).
 */
import { adjustStock, transferStock } from "../domain/transfers";
import { cancelPurchase, createPurchase, receivePurchase } from "../domain/purchases";
import { cancelSale, createSale, markPaid } from "../domain/sales";
import { applyMovement } from "../domain/stock";
import type {
  AdjustmentReason,
  Category,
  Customer,
  Godown,
  ID,
  InventoryState,
  Item,
  SaleLine,
  Supplier,
  Unit,
} from "../domain/types";
import type { Result } from "../domain/result";

/* ------------------------------------------------------------------ */
/* Masters                                                             */
/* ------------------------------------------------------------------ */

const GODOWNS: Godown[] = [
  { id: "bhw", code: "BHW", name: "Bhiwandi", city: "Bhiwandi", label: "Main godown" },
  { id: "and", code: "AND", name: "Andheri", city: "Mumbai", label: "City godown" },
];

const SUPPLIERS: Supplier[] = [
  { id: "s1", name: "Shree Metal Works", contact: "Haresh Patel", phone: "+91 98250 41762", city: "Rajkot", gstin: "24AAKFS4821M1Z3", leadTimeDays: 8 },
  { id: "s2", name: "Apex Polymers", contact: "Nikhil Desai", phone: "+91 97277 30418", city: "Vapi", gstin: "24AADCA7731Q1ZK", leadTimeDays: 5 },
  { id: "s3", name: "Voltline Appliances", contact: "Rohit Malhotra", phone: "+91 98110 66247", city: "New Delhi", gstin: "07AAGCV5509H1Z8", leadTimeDays: 10 },
  { id: "s4", name: "Firozabad Glass House", contact: "Sameer Qureshi", phone: "+91 94120 58833", city: "Firozabad", gstin: "09AAJFF2264B1ZQ", leadTimeDays: 12 },
  { id: "s5", name: "CleanPro Home Products", contact: "Kavita Shah", phone: "+91 99099 12570", city: "Ahmedabad", gstin: "24AAECC9046R1Z1", leadTimeDays: 6 },
];

const CUSTOMERS: Customer[] = [
  { id: "c1", name: "Sharma Home Store", contact: "Anil Sharma", phone: "+91 98201 33417", city: "Thane", gstin: "27AAFPS6204K1Z9", creditDays: 15 },
  { id: "c2", name: "Patel Kitchen Mart", contact: "Jignesh Patel", phone: "+91 98220 71935", city: "Pune", gstin: "27AAQPP3318D1ZB", creditDays: 30 },
  { id: "c3", name: "Kumar Home Needs", contact: "Suresh Kumar", phone: "+91 99673 20561", city: "Vashi", gstin: "27ABMPK7092N1Z4", creditDays: 15 },
  { id: "c4", name: "Fresh Homes", contact: "Neha D'Souza", phone: "+91 98197 44208", city: "Andheri", gstin: "27AAJFF1186G1Z2", creditDays: 7 },
  { id: "c5", name: "Mehta & Sons", contact: "Paresh Mehta", phone: "+91 98211 58472", city: "Borivali", gstin: "27AACFM4471J1ZE", creditDays: 15 },
  { id: "c6", name: "New India Traders", contact: "Farhan Shaikh", phone: "+91 98925 60314", city: "Dadar", gstin: "27AADFN8820C1Z6", creditDays: 30 },
  { id: "c7", name: "Rao Crockery", contact: "Lakshmi Rao", phone: "+91 97690 22871", city: "Navi Mumbai", gstin: "27AAZPR5543F1ZT", creditDays: 15 },
  { id: "c8", name: "Sai Kitchenware", contact: "Ganesh Pawar", phone: "+91 98694 17025", city: "Panvel", gstin: "27AASFS2097L1ZM", creditDays: 7 },
  { id: "c9", name: "Joshi Appliances", contact: "Mandar Joshi", phone: "+91 94221 86340", city: "Nashik", gstin: "27AAHFJ6612P1Z0", creditDays: 15 },
  { id: "c10", name: "Gupta Utensils", contact: "Ravi Gupta", phone: "+91 98670 93158", city: "Kalyan", gstin: "27AAKPG3985E1ZW", creditDays: 15 },
];

interface ItemSpec {
  sku: string;
  name: string;
  category: Category;
  unit: Unit;
  cost: number;
  sell: number;
  min: number;
  supplier: ID;
  /** current stock: [Bhiwandi, Andheri] */
  stock: [number, number];
}

/* First 11 rows are exactly the Stock list mockup; the rest are filled so totals hit
   24 items · 1,186 units · ₹18,42,650 at cost. */
const ITEMS: ItemSpec[] = [
  { sku: "GD-AP-007", name: "Mixer Grinder 750W", category: "Appliances", unit: "pcs", cost: 2450, sell: 3290, min: 8, supplier: "s3", stock: [0, 0] },
  { sku: "GD-ST-011", name: "Glass Jar 1L", category: "Storage", unit: "pcs", cost: 140, sell: 210, min: 24, supplier: "s4", stock: [9, 3] },
  { sku: "GD-CW-014", name: "Non-stick Tawa 28cm", category: "Cookware", unit: "pcs", cost: 620, sell: 899, min: 10, supplier: "s1", stock: [3, 1] },
  { sku: "GD-TW-005", name: "Dinner Set 24pc", category: "Tableware", unit: "set", cost: 1980, sell: 2790, min: 10, supplier: "s4", stock: [6, 2] },
  { sku: "GD-ST-003", name: "Steel Tiffin 3-tier", category: "Storage", unit: "pcs", cost: 410, sell: 595, min: 15, supplier: "s1", stock: [18, 0] },
  { sku: "GD-ST-006", name: "Airtight Container Set (5)", category: "Storage", unit: "set", cost: 520, sell: 749, min: 25, supplier: "s2", stock: [64, 22] },
  { sku: "GD-AP-002", name: "Electric Kettle 1.5L", category: "Appliances", unit: "pcs", cost: 690, sell: 1049, min: 12, supplier: "s3", stock: [27, 11] },
  { sku: "GD-CW-009", name: "Kadhai 2.5L Triply", category: "Cookware", unit: "pcs", cost: 1240, sell: 1790, min: 15, supplier: "s1", stock: [34, 8] },
  { sku: "GD-CL-001", name: "Microfibre Mop Set", category: "Cleaning", unit: "set", cost: 310, sell: 465, min: 30, supplier: "s5", stock: [86, 30] },
  { sku: "GD-CW-002", name: "Pressure Cooker 5L", category: "Cookware", unit: "pcs", cost: 1450, sell: 2150, min: 20, supplier: "s1", stock: [42, 12] },
  { sku: "GD-TW-012", name: "Steel Glass Set of 6", category: "Tableware", unit: "set", cost: 260, sell: 389, min: 40, supplier: "s4", stock: [120, 40] },
  { sku: "GD-AP-004", name: "Induction Cooktop 2000W", category: "Appliances", unit: "pcs", cost: 2100, sell: 2990, min: 10, supplier: "s3", stock: [34, 12] },
  { sku: "GD-AP-009", name: "OTG Oven 28L", category: "Appliances", unit: "pcs", cost: 4800, sell: 6490, min: 6, supplier: "s3", stock: [28, 8] },
  { sku: "GD-AP-011", name: "Air Fryer 4.2L", category: "Appliances", unit: "pcs", cost: 3900, sell: 5490, min: 8, supplier: "s3", stock: [26, 10] },
  { sku: "GD-AP-015", name: "Kitchen Chimney 60cm", category: "Appliances", unit: "pcs", cost: 9800, sell: 13490, min: 5, supplier: "s3", stock: [26, 6] },
  { sku: "GD-AP-013", name: "Water Purifier RO 7L", category: "Appliances", unit: "pcs", cost: 8900, sell: 12490, min: 6, supplier: "s3", stock: [24, 8] },
  { sku: "GD-AP-010", name: "Microwave Oven 25L", category: "Appliances", unit: "pcs", cost: 6200, sell: 8490, min: 6, supplier: "s3", stock: [20, 8] },
  { sku: "GD-CW-005", name: "Triply Cookware Set 5pc", category: "Cookware", unit: "set", cost: 3600, sell: 4990, min: 8, supplier: "s1", stock: [30, 10] },
  { sku: "GD-CW-011", name: "Cast Iron Skillet 26cm", category: "Cookware", unit: "pcs", cost: 984, sell: 1390, min: 12, supplier: "s1", stock: [32, 12] },
  { sku: "GD-ST-008", name: "Steel Masala Dabba", category: "Storage", unit: "pcs", cost: 380, sell: 549, min: 20, supplier: "s1", stock: [52, 20] },
  { sku: "GD-ST-014", name: "Insulated Casserole Set (3)", category: "Storage", unit: "set", cost: 1150, sell: 1649, min: 15, supplier: "s2", stock: [40, 12] },
  { sku: "GD-TW-008", name: "Copper Water Bottle 1L", category: "Tableware", unit: "pcs", cost: 520, sell: 749, min: 20, supplier: "s1", stock: [48, 16] },
  { sku: "GD-CL-004", name: "Dish Rack 2-tier Steel", category: "Cleaning", unit: "pcs", cost: 913, sell: 1290, min: 12, supplier: "s5", stock: [28, 10] },
  { sku: "GD-CL-007", name: "Kitchen Scrub Pack (12)", category: "Cleaning", unit: "box", cost: 95, sell: 149, min: 30, supplier: "s2", stock: [96, 32] },
];

const itemIdBySku = new Map(ITEMS.map((it, i) => [it.sku, `i${i + 1}`]));
const specBySku = new Map(ITEMS.map((it) => [it.sku, it]));
function iid(sku: string): ID {
  const id = itemIdBySku.get(sku);
  if (!id) throw new Error(`Unknown SKU ${sku}`);
  return id;
}
function sell(sku: string) {
  return specBySku.get(sku)!.sell;
}
function cost(sku: string) {
  return specBySku.get(sku)!.cost;
}

// Short aliases for readability below
const MIXER = "GD-AP-007", JAR = "GD-ST-011", TAWA = "GD-CW-014", DINNER = "GD-TW-005",
  TIFFIN = "GD-ST-003", AIRTIGHT = "GD-ST-006", KETTLE = "GD-AP-002", KADHAI = "GD-CW-009",
  MOP = "GD-CL-001", COOKER = "GD-CW-002", GLASS = "GD-TW-012", INDUCTION = "GD-AP-004",
  OTG = "GD-AP-009", FRYER = "GD-AP-011", CHIMNEY = "GD-AP-015", PURIFIER = "GD-AP-013",
  MICROWAVE = "GD-AP-010", COOKSET = "GD-CW-005", SKILLET = "GD-CW-011", MASALA = "GD-ST-008",
  CASSEROLE = "GD-ST-014", COPPER = "GD-TW-008", RACK = "GD-CL-004", SCRUB = "GD-CL-007";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/** "2026-11-22 16:12" in IST → Date */
function at(s: string): Date {
  return new Date(s.replace(" ", "T") + ":00+05:30");
}

/** Mulberry32 — tiny deterministic PRNG */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type LineSpec = [sku: string, qty: number, price?: number];

const GENERAL_POOL: [string, number][] = [
  [COOKER, 10], [KADHAI, 8], [GLASS, 8], [KETTLE, 6], [MOP, 6], [AIRTIGHT, 4], [CASSEROLE, 3],
  [MASALA, 3], [COPPER, 3], [TIFFIN, 2], [RACK, 2], [SCRUB, 2], [SKILLET, 2], [COOKSET, 2],
  [INDUCTION, 2], [FRYER, 1], [DINNER, 1], [JAR, 1],
];
const APPLIANCE_POOL: [string, number][] = [
  [KETTLE, 6], [INDUCTION, 5], [FRYER, 4], [OTG, 3], [MICROWAVE, 2], [CHIMNEY, 1], [PURIFIER, 1],
  [COOKER, 3],
];
const FIT_QTYS = [1, 2, 4, 5, 10, 20, 25, 40, 50];

/**
 * Lines whose net (ex-GST) total is exactly `target`. Fixed lines first, then items
 * from a weighted pool at list price, then one closing line whose unit price is a
 * small discount (≤ 12%) chosen so the total is exact to the paisa.
 */
function fitLines(target: number, rand: () => number, fixed: LineSpec[], pool: [string, number][]): SaleLine[] {
  const lines: SaleLine[] = fixed.map(([sku, qty, price]) => ({ itemId: iid(sku), qty, unitPrice: price ?? sell(sku) }));
  const used = new Set(fixed.map(([sku]) => sku));
  let remaining = Math.round((target - lines.reduce((a, l) => a + l.qty * l.unitPrice, 0)) * 100) / 100;
  if (remaining < 0) throw new Error(`Fixed lines exceed target ${target}`);

  const pick = (exclude: Set<string>) => {
    const options = pool.filter(([sku]) => !exclude.has(sku));
    const total = options.reduce((a, [, w]) => a + w, 0);
    let r = rand() * total;
    for (const [sku, w] of options) {
      r -= w;
      if (r <= 0) return sku;
    }
    return options[options.length - 1]?.[0];
  };

  const extra = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < extra && remaining > 4000; i++) {
    const sku = pick(used);
    if (!sku) break;
    const price = sell(sku);
    const share = 0.25 + rand() * 0.3;
    const qty = Math.min(60, Math.floor((remaining * share) / price));
    if (qty < 1 || qty * price > remaining - 1500) continue;
    lines.push({ itemId: iid(sku), qty, unitPrice: price });
    used.add(sku);
    remaining -= qty * price;
  }

  if (remaining > 0) {
    // Closing line: try pool items in weighted order for an exact discounted price.
    const candidates = [...pool].sort((a, b) => b[1] - a[1]).map(([sku]) => sku).filter((s) => !used.has(s));
    const paise = Math.round(remaining * 100);
    for (const sku of candidates) {
      const list = sell(sku);
      const minQ = Math.max(1, Math.ceil(remaining / list));
      const maxQ = Math.floor(remaining / (list * 0.88));
      // Prefer "round" quantities, then any quantity giving a whole-paise price.
      const qs = [...FIT_QTYS.filter((q) => q >= minQ && q <= maxQ)];
      for (let q = minQ; q <= Math.min(maxQ, 80); q++) if (!qs.includes(q)) qs.push(q);
      for (const q of qs) {
        if (paise % q === 0) {
          lines.push({ itemId: iid(sku), qty: q, unitPrice: paise / q / 100 });
          return lines;
        }
      }
    }
    throw new Error(`Could not fit lines to ${target} (remaining ${remaining})`);
  }
  return lines;
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

interface POSpec {
  id: string;
  supplier: ID;
  godown: ID;
  lines: [sku: string, qty: number][];
  ordered: string;
  expected?: string;
  received?: string;
  cancelled?: string;
  note?: string;
}

const PURCHASES: POSpec[] = [
  { id: "PO-2030", supplier: "s3", godown: "bhw", ordered: "2026-09-23 11:00", received: "2026-10-03 12:30", lines: [[KETTLE, 30], [INDUCTION, 20], [MIXER, 12]] },
  { id: "PO-2031", supplier: "s1", godown: "bhw", ordered: "2026-09-28 10:40", received: "2026-10-06 15:10", lines: [[COOKER, 60], [KADHAI, 40]] },
  { id: "PO-2032", supplier: "s2", godown: "bhw", ordered: "2026-10-03 12:15", received: "2026-10-08 11:45", lines: [[AIRTIGHT, 60], [CASSEROLE, 30]] },
  { id: "PO-2033", supplier: "s5", godown: "bhw", ordered: "2026-10-07 10:05", received: "2026-10-13 16:20", lines: [[MOP, 80], [RACK, 20]] },
  { id: "PO-2034", supplier: "s4", godown: "bhw", ordered: "2026-10-12 14:30", received: "2026-10-24 13:00", lines: [[GLASS, 150], [JAR, 12]] },
  { id: "PO-2035", supplier: "s3", godown: "bhw", ordered: "2026-10-19 11:20", received: "2026-10-29 12:40", lines: [[FRYER, 20], [OTG, 12], [MICROWAVE, 10]] },
  { id: "PO-2036", supplier: "s1", godown: "bhw", ordered: "2026-10-27 10:30", received: "2026-11-04 14:30", lines: [[TAWA, 20], [COOKER, 50], [KADHAI, 30], [SKILLET, 20]] },
  { id: "PO-2037", supplier: "s3", godown: "bhw", ordered: "2026-10-30 15:00", received: "2026-11-09 11:15", lines: [[CHIMNEY, 10], [PURIFIER, 10], [KETTLE, 20]] },
  { id: "PO-2038", supplier: "s5", godown: "bhw", ordered: "2026-11-05 10:10", cancelled: "2026-11-06 12:00", lines: [[MOP, 40]], note: "Duplicate of PO-2033 top-up — cancelled." },
  { id: "PO-2039", supplier: "s1", godown: "bhw", ordered: "2026-11-02 12:00", received: "2026-11-10 15:45", lines: [[MASALA, 40], [COPPER, 40], [TIFFIN, 30]] },
  { id: "PO-2040", supplier: "s2", godown: "bhw", ordered: "2026-11-07 11:30", received: "2026-11-12 14:30", lines: [[AIRTIGHT, 40], [CASSEROLE, 12], [SCRUB, 80]] },
  { id: "PO-2043", supplier: "s4", godown: "bhw", ordered: "2026-11-09 12:20", expected: "2026-11-21 12:00", lines: [[JAR, 48], [GLASS, 60]], note: "Supplier says the truck was delayed at Agra. New ETA 25 Nov." },
  { id: "PO-2041", supplier: "s1", godown: "bhw", ordered: "2026-11-16 11:20", expected: "2026-11-24 12:00", lines: [[TAWA, 40], [KADHAI, 20], [COOKER, 30], [TIFFIN, 30]], note: "Supplier confirmed dispatch on 21 Nov via transport (LR 88213)." },
  { id: "PO-2042", supplier: "s3", godown: "bhw", ordered: "2026-11-18 16:05", expected: "2026-11-28 12:00", lines: [[KETTLE, 40], [FRYER, 4]] },
];

type SOStatus = "draft" | "invoiced" | "paid" | "cancelled-draft" | "cancelled-invoice";

interface SOSpec {
  id: string;
  customer: ID;
  godown: ID;
  at: string;
  status: SOStatus;
  /** explicit lines (exact) */
  lines?: LineSpec[];
  /** or: generate lines to this net (ex-GST) total, with optional fixed lines */
  net?: number;
  fixed?: LineSpec[];
  pool?: "general" | "appliance";
  paid?: string;
  cancelled?: string;
  customerRef?: string;
  notes?: string;
}

const SALES: SOSpec[] = [
  // late September
  { id: "SO-1052", customer: "c6", godown: "bhw", at: "2026-09-25 12:10", status: "paid", net: 21400, paid: "2026-10-14 11:00" },
  { id: "SO-1053", customer: "c1", godown: "bhw", at: "2026-09-28 15:30", status: "paid", net: 26900, fixed: [[TAWA, 4]], paid: "2026-10-09 10:30" },
  { id: "SO-1054", customer: "c9", godown: "bhw", at: "2026-09-30 11:45", status: "paid", net: 31800, pool: "appliance", paid: "2026-10-12 16:00" },
  // October 1–22 (net 5,16,407 → same days as Nov for the 12.4% comparison)
  { id: "SO-1055", customer: "c2", godown: "and", at: "2026-10-01 11:20", status: "paid", net: 32400, paid: "2026-10-27 12:00" },
  { id: "SO-1056", customer: "c3", godown: "bhw", at: "2026-10-03 16:05", status: "paid", net: 41250, fixed: [[TAWA, 5]], paid: "2026-10-15 11:30" },
  { id: "SO-1057", customer: "c4", godown: "and", at: "2026-10-05 10:50", status: "paid", net: 28900, paid: "2026-10-10 15:00" },
  { id: "SO-1058", customer: "c9", godown: "bhw", at: "2026-10-06 14:15", status: "paid", net: 45600, fixed: [[MIXER, 5]], pool: "appliance", paid: "2026-10-19 12:20" },
  { id: "SO-1059", customer: "c5", godown: "bhw", at: "2026-10-08 12:40", status: "paid", net: 36800, fixed: [[TAWA, 6]], paid: "2026-10-21 10:45" },
  { id: "SO-1060", customer: "c7", godown: "and", at: "2026-10-09 15:25", status: "paid", net: 39150, paid: "2026-10-22 14:10" },
  { id: "SO-1061", customer: "c6", godown: "bhw", at: "2026-10-12 11:10", status: "paid", net: 33700, paid: "2026-11-05 11:00" },
  { id: "SO-1062", customer: "c8", godown: "bhw", at: "2026-10-13 13:35", status: "paid", net: 42300, fixed: [[TAWA, 3]], paid: "2026-10-19 16:30" },
  { id: "SO-1063", customer: "c10", godown: "and", at: "2026-10-14 16:50", status: "paid", net: 30950, paid: "2026-10-28 12:15" },
  { id: "SO-1064", customer: "c1", godown: "bhw", at: "2026-10-15 10:20", status: "paid", net: 47200, fixed: [[MIXER, 3], [TAWA, 8]], paid: "2026-10-29 11:40" },
  { id: "SO-1065", customer: "c2", godown: "and", at: "2026-10-16 12:55", status: "paid", net: 35600, paid: "2026-11-12 10:30" },
  { id: "SO-1066", customer: "c4", godown: "and", at: "2026-10-19 11:30", status: "paid", net: 38400, paid: "2026-10-24 15:20" },
  { id: "SO-1067", customer: "c3", godown: "bhw", at: "2026-10-20 15:10", status: "paid", net: 29800, fixed: [[TAWA, 4]], paid: "2026-11-02 12:00" },
  { id: "SO-1068", customer: "c5", godown: "bhw", at: "2026-10-21 10:15", status: "cancelled-draft", lines: [[DINNER, 4], [GLASS, 12]], cancelled: "2026-10-22 12:30" },
  { id: "SO-1069", customer: "c8", godown: "bhw", at: "2026-10-22 14:40", status: "paid", net: 34357, paid: "2026-10-28 11:10" },
  // late October
  { id: "SO-1070", customer: "c6", godown: "bhw", at: "2026-10-24 10:30", status: "paid", net: 18600, paid: "2026-11-16 12:40" },
  {
    id: "SO-1071", customer: "c10", godown: "and", at: "2026-10-24 15:05", status: "invoiced",
    lines: [[KADHAI, 4], [COOKER, 4], [MASALA, 8, 530]],
  },
  { id: "SO-1072", customer: "c2", godown: "and", at: "2026-10-26 12:20", status: "paid", net: 44700, paid: "2026-11-18 15:30" },
  { id: "SO-1073", customer: "c7", godown: "and", at: "2026-10-27 16:45", status: "paid", net: 27300, paid: "2026-11-09 11:20" },
  {
    id: "SO-1074", customer: "c9", godown: "bhw", at: "2026-10-28 11:40", status: "invoiced",
    lines: [[MIXER, 4], [KETTLE, 6], [INDUCTION, 2], [FRYER, 2, 5033]],
  },
  { id: "SO-1075", customer: "c5", godown: "bhw", at: "2026-10-30 13:15", status: "paid", net: 41200, fixed: [[JAR, 10]], paid: "2026-11-11 10:40" },
  // November (net 5,80,441 → invoiced ₹6,84,920 incl. GST)
  { id: "SO-1076", customer: "c6", godown: "bhw", at: "2026-11-03 12:05", status: "invoiced", net: 92400, customerRef: "NIT/2611/031" },
  { id: "SO-1077", customer: "c9", godown: "bhw", at: "2026-11-06 15:40", status: "paid", net: 78630, fixed: [[MIXER, 2]], pool: "appliance", paid: "2026-11-19 12:10" },
  { id: "SO-1078", customer: "c2", godown: "bhw", at: "2026-11-10 11:25", status: "invoiced", net: 96260, fixed: [[KETTLE, 6]] },
  {
    id: "SO-1079", customer: "c8", godown: "bhw", at: "2026-11-14 12:15", status: "paid",
    lines: [[TAWA, 12], [KADHAI, 3], [MOP, 4, 460.5]], paid: "2026-11-20 16:00",
  },
  { id: "SO-1080", customer: "c1", godown: "bhw", at: "2026-11-15 14:30", status: "invoiced", net: 84300, fixed: [[TIFFIN, 6], [COOKER, 10]] },
  { id: "SO-1081", customer: "c3", godown: "bhw", at: "2026-11-16 10:55", status: "invoiced", net: 80951, fixed: [[TIFFIN, 8], [KETTLE, 4]] },
  {
    id: "SO-1082", customer: "c7", godown: "and", at: "2026-11-17 13:20", status: "draft",
    lines: [[DINNER, 2], [GLASS, 6]],
  },
  {
    id: "SO-1083", customer: "c6", godown: "bhw", at: "2026-11-18 11:50", status: "invoiced",
    lines: [[COOKER, 12], [KADHAI, 8], [GLASS, 24], [MOP, 6], [SCRUB, 6], [COPPER, 2, 680]],
    customerRef: "NIT/2611/058",
  },
  {
    id: "SO-1084", customer: "c5", godown: "bhw", at: "2026-11-19 11:00", status: "cancelled-invoice",
    lines: [[AIRTIGHT, 8, 743.75]], cancelled: "2026-11-20 10:05",
  },
  {
    id: "SO-1085", customer: "c4", godown: "and", at: "2026-11-20 12:30", status: "paid",
    lines: [[GLASS, 20], [MOP, 12], [AIRTIGHT, 7], [CASSEROLE, 3, 1599]], paid: "2026-11-21 10:18",
  },
  {
    id: "SO-1086", customer: "c2", godown: "and", at: "2026-11-21 15:40", status: "invoiced",
    lines: [[TAWA, 3, 900], [KETTLE, 8, 1037.5]],
  },
  {
    id: "SO-1087", customer: "c1", godown: "bhw", at: "2026-11-22 16:12", status: "invoiced",
    lines: [[TAWA, 6], [COOKER, 8], [KADHAI, 6], [GLASS, 12], [COPPER, 4, 749.5]],
    customerRef: "SHS/PO/2198",
  },
  {
    id: "SO-1088", customer: "c3", godown: "bhw", at: "2026-11-23 09:05", status: "draft",
    lines: [[COOKER, 4], [KADHAI, 2], [GLASS, 10, 362]],
    notes: "Deliver to Vashi store before 11 AM.",
  },
];

interface TRSpec {
  id: string;
  sku: string;
  from: ID;
  to: ID;
  qty: number;
  at: string;
  note?: string;
}

const TRANSFERS: TRSpec[] = [
  { id: "TR-0305", sku: KETTLE, from: "bhw", to: "and", qty: 10, at: "2026-10-06 17:10", note: "Diwali demand at city counter" },
  { id: "TR-0306", sku: MOP, from: "bhw", to: "and", qty: 30, at: "2026-10-09 16:30" },
  { id: "TR-0307", sku: GLASS, from: "bhw", to: "and", qty: 40, at: "2026-10-14 17:45" },
  { id: "TR-0308", sku: AIRTIGHT, from: "bhw", to: "and", qty: 20, at: "2026-10-20 16:15" },
  { id: "TR-0309", sku: COOKER, from: "bhw", to: "and", qty: 10, at: "2026-10-27 17:20" },
  { id: "TR-0310", sku: KADHAI, from: "bhw", to: "and", qty: 8, at: "2026-11-05 16:40" },
  { id: "TR-0311", sku: COOKER, from: "and", to: "bhw", qty: 6, at: "2026-11-12 17:05", note: "Back to main for bulk order" },
  { id: "TR-0312", sku: TAWA, from: "bhw", to: "and", qty: 4, at: "2026-11-19 17:02" },
];

interface ADJSpec {
  sku: string;
  godown: ID;
  qty: number;
  reason: AdjustmentReason;
  note?: string;
  at: string;
}

const ADJUSTMENTS: ADJSpec[] = [
  { sku: MOP, godown: "and", qty: 2, reason: "Count correction", note: "Monthly count", at: "2026-10-16 18:00" },
  { sku: KETTLE, godown: "bhw", qty: -1, reason: "Lost", note: "Missing after Diwali rush", at: "2026-10-22 18:20" },
  { sku: TAWA, godown: "bhw", qty: -1, reason: "Damaged", note: "coating chipped", at: "2026-11-10 09:48" },
  { sku: JAR, godown: "and", qty: -3, reason: "Damaged", note: "Broken in handling", at: "2026-11-22 11:05" },
];

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */

type Action = { at: Date; order: number; run: (s: InventoryState) => Result; label: string };
/** Net stock effect per (item, godown) — used to compute OPENING balances. */
type Effect = { itemId: ID; godownId: ID; qty: number; at: number };

function emptyState(): InventoryState {
  const items: Record<ID, Item> = {};
  const stock: Record<ID, Record<ID, number>> = {};
  ITEMS.forEach((it, i) => {
    const id = `i${i + 1}`;
    items[id] = {
      id,
      sku: it.sku,
      name: it.name,
      category: it.category,
      unit: it.unit,
      costPrice: it.cost,
      sellPrice: it.sell,
      minLevel: it.min,
      preferredSupplierId: it.supplier,
    };
    stock[id] = { bhw: 0, and: 0 };
  });
  return {
    items,
    godowns: Object.fromEntries(GODOWNS.map((g) => [g.id, g])),
    customers: Object.fromEntries(CUSTOMERS.map((c) => [c.id, c])),
    suppliers: Object.fromEntries(SUPPLIERS.map((s) => [s.id, s])),
    stock,
    movements: [],
    purchases: {},
    sales: {},
    transfers: {},
    activity: [],
    counters: { po: 2043, so: 1088, tr: 312, mv: 0, act: 0, item: ITEMS.length, adj: 0 },
  };
}

/** Fail loudly (listing every problem) if any running balance would dip below zero. */
function verifyRunningBalances(effects: Effect[], net: Map<string, number>) {
  const problems: string[] = [];
  ITEMS.forEach((it, i) => {
    const itemId = `i${i + 1}`;
    GODOWNS.forEach((g, gi) => {
      const key = `${itemId}|${g.id}`;
      let bal = it.stock[gi]! - (net.get(key) ?? 0);
      let min = bal;
      const mine = effects.filter((x) => `${x.itemId}|${x.godownId}` === key).sort((a, b) => a.at - b.at);
      for (const e of mine) {
        bal += e.qty;
        min = Math.min(min, bal);
      }
      if (min < 0) problems.push(`${it.sku} ${g.code}: short by ${-min}`);
    });
  });
  if (problems.length) throw new Error(`Seed: running balance below zero → ${problems.join("; ")}`);
}

function must(r: Result, label: string): InventoryState {
  if (!r.ok) throw new Error(`Seed failed at ${label}: ${r.error.code} ${r.error.message}`);
  return r.state;
}

export function buildSeed(): InventoryState {
  const rand = rng(20261123);
  const actions: Action[] = [];
  const effects: Effect[] = [];
  let order = 0;
  const push = (when: Date, label: string, run: Action["run"]) =>
    actions.push({ at: when, order: order++, run, label });

  for (const po of PURCHASES) {
    const lines = po.lines.map(([sku, qty]) => ({ itemId: iid(sku), qty, unitCost: cost(sku) }));
    const ordered = at(po.ordered);
    push(ordered, `${po.id} create`, (s) =>
      createPurchase(
        s,
        {
          supplierId: po.supplier,
          godownId: po.godown,
          lines,
          orderDate: ordered.toISOString(),
          expectedDate: po.expected ? at(po.expected).toISOString() : undefined,
          note: po.note,
        },
        ordered,
        { id: po.id },
      ),
    );
    if (po.received) {
      push(at(po.received), `${po.id} receive`, (s) => receivePurchase(s, po.id, at(po.received!)));
      for (const l of lines) effects.push({ itemId: l.itemId, godownId: po.godown, qty: l.qty, at: at(po.received).getTime() });
    }
    if (po.cancelled) push(at(po.cancelled), `${po.id} cancel`, (s) => cancelPurchase(s, po.id, at(po.cancelled!)));
  }

  for (const so of SALES) {
    const lines: SaleLine[] = so.lines
      ? so.lines.map(([sku, qty, price]) => ({ itemId: iid(sku), qty, unitPrice: price ?? sell(sku) }))
      : fitLines(so.net!, rand, so.fixed ?? [], so.pool === "appliance" ? APPLIANCE_POOL : GENERAL_POOL);
    const when = at(so.at);
    const invoiceNow = so.status === "invoiced" || so.status === "paid" || so.status === "cancelled-invoice";
    push(when, `${so.id} create`, (s) =>
      createSale(
        s,
        {
          customerId: so.customer,
          godownId: so.godown,
          lines,
          orderDate: when.toISOString(),
          customerRef: so.customerRef,
          notes: so.notes,
        },
        when,
        { id: so.id, invoice: invoiceNow },
      ),
    );
    if (invoiceNow) for (const l of lines) effects.push({ itemId: l.itemId, godownId: so.godown, qty: -l.qty, at: when.getTime() });
    if (so.status === "paid") push(at(so.paid!), `${so.id} paid`, (s) => markPaid(s, so.id, at(so.paid!)));
    if (so.status === "cancelled-invoice" || so.status === "cancelled-draft") {
      push(at(so.cancelled!), `${so.id} cancel`, (s) => cancelSale(s, so.id, at(so.cancelled!)));
      if (so.status === "cancelled-invoice") {
        for (const l of lines) effects.push({ itemId: l.itemId, godownId: so.godown, qty: l.qty, at: at(so.cancelled!).getTime() });
      }
    }
  }

  for (const tr of TRANSFERS) {
    const when = at(tr.at);
    const itemId = iid(tr.sku);
    push(when, tr.id, (s) =>
      transferStock(s, { itemId, fromGodownId: tr.from, toGodownId: tr.to, qty: tr.qty, note: tr.note }, when, { id: tr.id }),
    );
    effects.push(
      { itemId, godownId: tr.from, qty: -tr.qty, at: when.getTime() },
      { itemId, godownId: tr.to, qty: tr.qty, at: when.getTime() },
    );
  }

  for (const adj of ADJUSTMENTS) {
    const when = at(adj.at);
    const itemId = iid(adj.sku);
    push(when, `ADJ ${adj.sku}`, (s) =>
      adjustStock(s, { itemId, godownId: adj.godown, qty: adj.qty, reason: adj.reason, note: adj.note }, when),
    );
    effects.push({ itemId, godownId: adj.godown, qty: adj.qty, at: when.getTime() });
  }

  // OPENING = desired current stock − net of every later movement
  const net = new Map<string, number>();
  for (const e of effects) net.set(`${e.itemId}|${e.godownId}`, (net.get(`${e.itemId}|${e.godownId}`) ?? 0) + e.qty);
  verifyRunningBalances(effects, net);

  let s = emptyState();
  const openingAt = at("2026-09-22 09:00").toISOString();
  ITEMS.forEach((it, i) => {
    const itemId = `i${i + 1}`;
    GODOWNS.forEach((g, gi) => {
      const target = it.stock[gi]!;
      const opening = target - (net.get(`${itemId}|${g.id}`) ?? 0);
      if (opening < 0) throw new Error(`Seed: negative opening for ${it.sku} in ${g.code}`);
      if (opening === 0) return;
      s = must(
        applyMovement(s, {
          itemId,
          godownId: g.id,
          qty: opening,
          type: "OPENING",
          ref: { type: "OPENING", id: "OPENING" },
          at: openingAt,
          note: "Opening balance",
        }),
        `opening ${it.sku}`,
      );
    });
  });

  actions.sort((a, b) => a.at.getTime() - b.at.getTime() || a.order - b.order);
  for (const a of actions) s = must(a.run(s), a.label);

  // Keep counters at the highest seeded numbers so new documents continue the sequence.
  return { ...s, counters: { ...s.counters, po: 2043, so: 1088, tr: 312 } };
}

let cached: InventoryState | null = null;

/** The seed is deterministic; build once and hand out the same (immutable) object. */
export function seed(): InventoryState {
  if (!cached) cached = buildSeed();
  return cached;
}

export const SEED_META = {
  owner: "Rakesh Kulkarni",
  ops: "Priya Nair",
  mainGodownId: "bhw",
};
