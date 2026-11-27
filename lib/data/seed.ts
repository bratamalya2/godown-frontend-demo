/**
 * Deterministic sample data — Godown v1.1 (Business.md §10).
 *
 * How it stays honest:
 *  1. Every document (31 POs, ~100 sales orders, transfers, adjustments) is replayed through the
 *     real domain functions, so each movement, balance and activity entry is genuine.
 *  2. OPENING balances (1 Aug) are worked out backwards from the target stock per godown, so the
 *     replay lands exactly on today's stock (1,186 units · ₹18,42,650 at cost).
 *  3. A few designated "calibration" lines are tuned arithmetically before the replay so the
 *     reference figures in Business.md §10.3 come out exact (November receipts, sold-at-cost,
 *     net sales, category margins, supplier spend, FIFO aging). The unit test
 *     `reference-figures.test.ts` asserts every one of them.
 */
import { adjustStock, transferStock } from "../domain/transfers";
import { cancelPurchase, createPurchase, receivePurchase } from "../domain/purchases";
import { cancelSale, createSale, markPaid } from "../domain/sales";
import { applyMovement } from "../domain/stock";
import type { Result } from "../domain/result";
import type {
  AdjustmentReason,
  Category,
  Customer,
  Godown,
  ID,
  InventoryState,
  Item,
  Supplier,
  Unit,
} from "../domain/types";

/* ================================================================== */
/* Masters                                                             */
/* ================================================================== */

const GODOWNS: Godown[] = [
  { id: "bhw", code: "BHW", name: "Bhiwandi", city: "Bhiwandi", label: "Main godown", kind: "Main", region: "Thane district", capacityUnits: 1400, inCharge: "Imran Shaikh" },
  { id: "and", code: "AND", name: "Andheri", city: "Mumbai", label: "City godown", kind: "City", region: "Mumbai", capacityUnits: 500, inCharge: "Sunil Patil" },
];

const SUPPLIERS: Supplier[] = [
  { id: "s1", name: "Apex Polymers", contact: "Nikhil Desai", phone: "+91 97277 30418", city: "Daman", gstin: "26AADCA7731Q1ZK", leadTimeDays: 6 },
  { id: "s2", name: "Shree Metal Works", contact: "Haresh Patel", phone: "+91 98250 41762", city: "Rajkot", gstin: "24AAKFS4821M1Z3", leadTimeDays: 8 },
  { id: "s3", name: "Kaveri Appliances", contact: "Ramesh Gowda", phone: "+91 98450 66247", city: "Bengaluru", gstin: "29AAGCK5509H1Z8", leadTimeDays: 12 },
  { id: "s4", name: "Orbit Cleaning Co.", contact: "Kavita Shah", phone: "+91 99099 12570", city: "Ahmedabad", gstin: "24AAECO9046R1Z1", leadTimeDays: 7 },
  { id: "s5", name: "Lakshmi Glassware", contact: "Sameer Qureshi", phone: "+91 94120 58833", city: "Firozabad", gstin: "09AAJFL2264B1ZQ", leadTimeDays: 3 },
];
const APEX = "s1", SHREE = "s2", KAVERI = "s3", ORBIT = "s4", LAKSHMI = "s5";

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
/** Customers served from Andheri; the rest from Bhiwandi. */
const ANDHERI_CUSTOMERS = new Set(["c2", "c4", "c7", "c10"]);

interface ItemSpec {
  key: string;
  sku: string;
  name: string;
  category: Category;
  unit: Unit;
  cost: number;
  sell: number;
  min: number;
  supplier: ID;
  /** Today's stock [Bhiwandi, Andheri] */
  stock: [number, number];
  /** Units sold per segment, incl. fixed documents: Aug 1–24, Aug 25–Sep 30, Oct 1–25, Oct 26–31, Nov 1–22 */
  sales: [number, number, number, number, number];
}

/*
 * Catalogue. Quantities × costs give, exactly: 24 items, 1,186 units, ₹18,42,650;
 * Cookware ₹6,21,400 · Appliances ₹4,48,900 · Storage ₹3,26,150 · Tableware ₹2,96,300 · Cleaning ₹1,49,900;
 * Bhiwandi 868 units ₹13,46,200 · Andheri 318 units ₹4,96,450.
 */
const ITEMS: ItemSpec[] = [
  { key: "mixer", sku: "GD-AP-007", name: "Mixer Grinder 750W", category: "Appliances", unit: "pcs", cost: 2450, sell: 3290, min: 8, supplier: KAVERI, stock: [0, 0], sales: [26, 30, 26, 0, 0] },
  { key: "jar", sku: "GD-ST-011", name: "Glass Jar 1L", category: "Storage", unit: "pcs", cost: 140, sell: 210, min: 24, supplier: LAKSHMI, stock: [9, 3], sales: [20, 14, 30, 15, 27] },
  { key: "tawa", sku: "GD-CW-014", name: "Non-stick Tawa 28cm", category: "Cookware", unit: "pcs", cost: 620, sell: 899, min: 10, supplier: SHREE, stock: [3, 1], sales: [12, 12, 20, 10, 27] },
  { key: "dinner", sku: "GD-TW-005", name: "Dinner Set 24pc", category: "Tableware", unit: "set", cost: 1980, sell: 2790, min: 10, supplier: SHREE, stock: [6, 2], sales: [8, 4, 5, 1, 3] },
  { key: "tiffin", sku: "GD-ST-003", name: "Steel Tiffin 3-tier", category: "Storage", unit: "pcs", cost: 410, sell: 595, min: 15, supplier: SHREE, stock: [18, 3], sales: [6, 7, 8, 5, 3] },
  { key: "airtight", sku: "GD-ST-006", name: "Airtight Container Set (5)", category: "Storage", unit: "set", cost: 520, sell: 749, min: 25, supplier: APEX, stock: [64, 22], sales: [10, 6, 6, 15, 18] },
  { key: "kettle", sku: "GD-AP-002", name: "Electric Kettle 1.5L", category: "Appliances", unit: "pcs", cost: 690, sell: 1049, min: 12, supplier: KAVERI, stock: [27, 11], sales: [8, 3, 4, 6, 47] },
  { key: "kadhai", sku: "GD-CW-009", name: "Kadhai 2.5L Triply", category: "Cookware", unit: "pcs", cost: 1240, sell: 1790, min: 15, supplier: SHREE, stock: [35, 8], sales: [8, 4, 3, 1, 17] },
  { key: "mop", sku: "GD-CL-001", name: "Microfibre Mop Set", category: "Cleaning", unit: "set", cost: 310, sell: 465, min: 30, supplier: ORBIT, stock: [54, 30], sales: [14, 11, 20, 14, 41] },
  { key: "cooker", sku: "GD-CW-002", name: "Pressure Cooker 5L", category: "Cookware", unit: "pcs", cost: 1450, sell: 2150, min: 20, supplier: SHREE, stock: [33, 12], sales: [12, 2, 4, 9, 20] },
  { key: "glass", sku: "GD-TW-012", name: "Steel Glass Set of 6", category: "Tableware", unit: "set", cost: 260, sell: 389, min: 40, supplier: LAKSHMI, stock: [78, 40], sales: [28, 14, 20, 30, 94] },
  { key: "hb", sku: "GD-AP-011", name: "Hand Blender 300W", category: "Appliances", unit: "pcs", cost: 520, sell: 749, min: 10, supplier: KAVERI, stock: [48, 11], sales: [8, 6, 14, 10, 10] },
  { key: "casserole", sku: "GD-CW-018", name: "Casserole Set (3)", category: "Cookware", unit: "set", cost: 965, sell: 1390, min: 8, supplier: APEX, stock: [29, 11], sales: [5, 3, 5, 3, 3] },
  { key: "spice", sku: "GD-ST-015", name: "Spice Box 7-in-1", category: "Storage", unit: "pcs", cost: 390, sell: 569, min: 10, supplier: SHREE, stock: [60, 20], sales: [8, 4, 9, 5, 3] },
  { key: "ladle", sku: "GD-CW-020", name: "Ladle Set (4)", category: "Cookware", unit: "set", cost: 400, sell: 579, min: 10, supplier: SHREE, stock: [58, 22], sales: [8, 5, 10, 5, 4] },
  { key: "dish", sku: "GD-CL-008", name: "Dish Rack", category: "Cleaning", unit: "pcs", cost: 660, sell: 949, min: 6, supplier: ORBIT, stock: [29, 11], sales: [4, 5, 5, 2, 2] },
  { key: "mug", sku: "GD-TW-021", name: "Mug Set (6)", category: "Tableware", unit: "set", cost: 698, sell: 999, min: 12, supplier: LAKSHMI, stock: [44, 16], sales: [5, 3, 6, 4, 2] },
  { key: "peeler", sku: "GD-CW-022", name: "Peeler", category: "Cookware", unit: "pcs", cost: 27, sell: 45, min: 30, supplier: SHREE, stock: [39, 11], sales: [10, 14, 16, 9, 98] },
  { key: "scrub", sku: "GD-CL-007", name: "Scrub Pack (12)", category: "Cleaning", unit: "box", cost: 95, sell: 149, min: 30, supplier: APEX, stock: [52, 16], sales: [12, 14, 16, 12, 36] },
  { key: "chimney", sku: "GD-AP-015", name: "Kitchen Chimney 60cm", category: "Appliances", unit: "pcs", cost: 9800, sell: 12690, min: 4, supplier: KAVERI, stock: [29, 11], sales: [5, 12, 4, 7, 6] },
  { key: "set", sku: "GD-CW-005", name: "Triply Cookware Set 5pc", category: "Cookware", unit: "set", cost: 4200, sell: 6090, min: 6, supplier: SHREE, stock: [75, 27], sales: [12, 23, 23, 16, 17] },
  { key: "trolley", sku: "GD-ST-019", name: "Kitchen Trolley 4-tier", category: "Storage", unit: "pcs", cost: 3870, sell: 5590, min: 5, supplier: APEX, stock: [45, 17], sales: [8, 12, 10, 8, 12] },
  { key: "bone", sku: "GD-TW-016", name: "Bone China Dinner Set 36pc", category: "Tableware", unit: "set", cost: 6300, sell: 9390, min: 4, supplier: LAKSHMI, stock: [23, 10], sales: [4, 7, 5, 5, 6] },
  { key: "vac", sku: "GD-CL-010", name: "Wet & Dry Vacuum Cleaner", category: "Cleaning", unit: "pcs", cost: 7000, sell: 10290, min: 3, supplier: ORBIT, stock: [10, 3], sales: [2, 1, 0, 2, 3] },
];

const IDX = new Map(ITEMS.map((it, i) => [it.key, i]));
const spec = (key: string) => ITEMS[IDX.get(key)!]!;
const iid = (key: string) => `i${IDX.get(key)! + 1}`;

/* ================================================================== */
/* Time helpers                                                        */
/* ================================================================== */

/** "2026-11-22 16:12" in IST */
function at(s: string): Date {
  return new Date(s.replace(" ", "T") + ":00+05:30");
}
const DAY = 864e5;
const NOW = at("2026-11-23 09:30");
const OPENING_AT = at("2026-08-01 09:00");
const NOV_1 = at("2026-11-01 00:00");
const OCT_1 = at("2026-10-01 00:00");
const OCT_23_0930 = at("2026-10-23 09:30");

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

/* ================================================================== */
/* Purchase orders (31): PO-2014 … PO-2044                             */
/* ================================================================== */

interface POSpec {
  id: string;
  supplier: ID;
  godown: ID;
  ordered: string;
  /** default: ordered date + supplier lead time, 6 PM */
  expected?: string;
  received?: string;
  cancelled?: string;
  /** [itemKey, qty, unitCost?] — unitCost defaults to the item cost */
  lines: [string, number, number?][];
  note?: string;
}

const PURCHASES: POSpec[] = [
  // before the 90-day window
  { id: "PO-2014", supplier: SHREE, godown: "bhw", ordered: "2026-07-29 11:00", received: "2026-08-06 12:00", lines: [["cooker", 30], ["kadhai", 20], ["set", 15], ["tawa", 15], ["peeler", 40]] },
  { id: "PO-2015", supplier: KAVERI, godown: "bhw", ordered: "2026-07-31 11:00", received: "2026-08-12 15:00", lines: [["mixer", 30], ["kettle", 20], ["chimney", 8], ["hb", 20]] },
  { id: "PO-2016", supplier: LAKSHMI, godown: "bhw", ordered: "2026-08-14 10:30", received: "2026-08-19 11:00", lines: [["glass", 60], ["jar", 40], ["bone", 6]] },
  { id: "PO-2017", supplier: ORBIT, godown: "bhw", ordered: "2026-08-14 11:00", received: "2026-08-21 11:00", lines: [["mop", 40], ["dish", 10]] },
  // received in the last 90 days (23)
  { id: "PO-2018", supplier: SHREE, godown: "bhw", ordered: "2026-08-26 11:00", received: "2026-09-03 11:00", lines: [["cooker", 25], ["kadhai", 15], ["tiffin", 20], ["set", 15]] },
  { id: "PO-2019", supplier: APEX, godown: "bhw", ordered: "2026-08-28 10:00", received: "2026-09-03 07:36", lines: [["trolley", 14], ["scrub", 3]] },
  { id: "PO-2020", supplier: KAVERI, godown: "bhw", ordered: "2026-08-30 11:00", received: "2026-09-11 11:00", lines: [["mixer", 25], ["chimney", 14], ["hb", 24], ["kettle", 15]] },
  { id: "PO-2021", supplier: ORBIT, godown: "bhw", ordered: "2026-09-02 11:00", received: "2026-09-09 11:00", lines: [["mop", 40], ["vac", 6]] },
  { id: "PO-2022", supplier: LAKSHMI, godown: "bhw", ordered: "2026-09-05 10:00", received: "2026-09-08 10:00", lines: [["bone", 3], ["jar", 40], ["glass", 40]] },
  { id: "PO-2023", supplier: SHREE, godown: "bhw", ordered: "2026-09-12 11:00", received: "2026-09-20 08:36", lines: [["set", 15], ["tawa", 15], ["peeler", 6], ["dinner", 10]] },
  { id: "PO-2024", supplier: LAKSHMI, godown: "bhw", ordered: "2026-09-15 10:00", received: "2026-09-23 10:00", lines: [["glass", 40], ["bone", 8], ["mug", 10]] },
  { id: "PO-2025", supplier: APEX, godown: "bhw", ordered: "2026-09-22 10:00", received: "2026-09-28 00:24", lines: [["trolley", 20], ["scrub", 4]] },
  { id: "PO-2026", supplier: KAVERI, godown: "bhw", ordered: "2026-09-25 11:00", received: "2026-10-07 11:00", lines: [["chimney", 2], ["mixer", 20], ["kettle", 10]] },
  { id: "PO-2027", supplier: SHREE, godown: "bhw", ordered: "2026-09-30 11:00", received: "2026-10-08 11:00", lines: [["kadhai", 20], ["set", 10], ["peeler", 8], ["cooker", 20]] },
  { id: "PO-2028", supplier: LAKSHMI, godown: "bhw", ordered: "2026-10-01 10:00", received: "2026-10-09 10:00", lines: [["bone", 8], ["glass", 20], ["jar", 30]] },
  { id: "PO-2029", supplier: ORBIT, godown: "bhw", ordered: "2026-10-02 11:00", received: "2026-10-11 14:22", lines: [["mop", 30], ["vac", 6]] },
  { id: "PO-2030", supplier: KAVERI, godown: "bhw", ordered: "2026-10-04 11:00", received: "2026-10-18 21:05", lines: [["chimney", 14], ["mixer", 10], ["hb", 10]] },
  { id: "PO-2031", supplier: SHREE, godown: "bhw", ordered: "2026-10-08 11:00", received: "2026-10-16 11:00", lines: [["tawa", 20], ["tiffin", 20], ["set", 20], ["cooker", 20]] },
  { id: "PO-2032", supplier: APEX, godown: "bhw", ordered: "2026-10-19 10:00", received: "2026-10-24 23:48", lines: [["trolley", 22], ["scrub", 5]] },
  { id: "PO-2033", supplier: LAKSHMI, godown: "bhw", ordered: "2026-10-20 10:00", received: "2026-10-23 10:00", lines: [["bone", 12], ["glass", 20], ["jar", 10]] },
  { id: "PO-2034", supplier: SHREE, godown: "bhw", ordered: "2026-10-21 11:00", received: "2026-10-29 13:24", lines: [["set", 42], ["tiffin", 10], ["peeler", 8]] },
  { id: "PO-2035", supplier: SHREE, godown: "bhw", ordered: "2026-10-24 11:00", received: "2026-11-03 11:00", lines: [["set", 45], ["peeler", 13], ["spice", 32], ["ladle", 3]] },
  { id: "PO-2036", supplier: SHREE, godown: "bhw", ordered: "2026-10-27 10:30", received: "2026-11-04 14:30", lines: [["tawa", 20], ["cooker", 30], ["kadhai", 25, 1244]] },
  { id: "PO-2037", supplier: LAKSHMI, godown: "and", ordered: "2026-10-27 11:00", received: "2026-11-01 11:00", lines: [["jar", 8], ["glass", 68]] },
  { id: "PO-2038", supplier: KAVERI, godown: "bhw", ordered: "2026-10-28 11:00", received: "2026-11-09 10:30", lines: [["kettle", 40], ["hb", 10], ["chimney", 4]] },
  { id: "PO-2039", supplier: ORBIT, godown: "and", ordered: "2026-11-01 11:00", received: "2026-11-08 10:00", lines: [["mop", 40], ["vac", 2]] },
  { id: "PO-2040", supplier: APEX, godown: "bhw", ordered: "2026-11-06 11:30", received: "2026-11-12 14:30", lines: [["trolley", 10], ["scrub", 48], ["airtight", 12]] },
  // open
  { id: "PO-2041", supplier: SHREE, godown: "bhw", ordered: "2026-11-16 11:20", lines: [["tawa", 40], ["kadhai", 20], ["cooker", 30], ["tiffin", 30]], note: "Supplier confirmed dispatch on 21 Nov via transport (LR 88213)." },
  { id: "PO-2042", supplier: SHREE, godown: "bhw", ordered: "2026-11-17 12:10", cancelled: "2026-11-17 16:40", lines: [["tawa", 25]], note: "Raised twice by mistake — PO-2041 already covers the Tawa." },
  { id: "PO-2043", supplier: LAKSHMI, godown: "and", ordered: "2026-11-18 12:20", lines: [["jar", 48], ["glass", 60]], note: "Supplier says the truck was delayed at Agra. New ETA 25 Nov." },
  { id: "PO-2044", supplier: KAVERI, godown: "bhw", ordered: "2026-11-20 16:05", lines: [["kettle", 40], ["hb", 30]] },
];

/* ================================================================== */
/* Fixed sales documents (the ones the mockups and docs name)          */
/* ================================================================== */

type SOStatus = "draft" | "invoiced" | "paid" | "cancelled-draft" | "cancelled-invoice";

/** [itemKey, qty, unitPrice?] — unitPrice defaults to the item's selling price */
type LineSpec = [string, number, number?];

interface SOSpec {
  id: string;
  customer: ID;
  godown: ID;
  at: string;
  status: SOStatus;
  lines: LineSpec[];
  paid?: string;
  cancelled?: string;
  customerRef?: string;
  notes?: string;
  generated?: boolean;
  /** Fit the last line's price (₹ and paise) so the grand totals of the small unpaid invoices sum to this. */
  fitGrandTo?: number;
}

const FIXED_SALES: SOSpec[] = [
  { id: "SO-1071", customer: "c10", godown: "and", at: "2026-10-24 15:05", status: "invoiced", lines: [["kadhai", 4], ["cooker", 4], ["spice", 8, 530]] },
  // An October order cancelled in November: returns one ₹27 Peeler, which is why
  // "sold at cost" (₹4,08,081) is ₹27 below November's invoice cost (₹4,08,108).
  { id: "SO-1072", customer: "c5", godown: "bhw", at: "2026-10-27 12:20", status: "cancelled-invoice", lines: [["peeler", 1]], cancelled: "2026-11-02 11:15" },
  { id: "SO-1074", customer: "c9", godown: "bhw", at: "2026-10-28 11:40", status: "invoiced", lines: [["chimney", 2], ["kettle", 6], ["hb", 5, 765.2]] },
  { id: "SO-1079", customer: "c8", godown: "bhw", at: "2026-11-14 12:15", status: "paid", paid: "2026-11-20 16:00", lines: [["tawa", 12], ["kadhai", 3], ["mop", 4, 460.5]] },
  { id: "SO-1082", customer: "c7", godown: "and", at: "2026-11-17 13:20", status: "draft", lines: [["dinner", 2, 2789.83], ["glass", 6, 400]] },
  { id: "SO-1083", customer: "c6", godown: "bhw", at: "2026-11-18 11:50", status: "invoiced", customerRef: "NIT/2611/058", lines: [["cooker", 12], ["kadhai", 8], ["glass", 24], ["mop", 6], ["scrub", 6], ["peeler", 32, 42.5]] },
  { id: "SO-1084", customer: "c5", godown: "bhw", at: "2026-11-19 11:00", status: "cancelled-invoice", cancelled: "2026-11-20 10:05", lines: [["airtight", 8, 743.75]] },
  { id: "SO-1085", customer: "c4", godown: "and", at: "2026-11-20 12:30", status: "paid", paid: "2026-11-21 10:18", lines: [["glass", 20], ["mop", 12], ["airtight", 7], ["casserole", 3, 1599]] },
  { id: "SO-1086", customer: "c2", godown: "and", at: "2026-11-21 15:40", status: "invoiced", lines: [["tawa", 3, 900], ["kettle", 8, 1037.5]] },
  { id: "SO-1087", customer: "c1", godown: "bhw", at: "2026-11-22 16:12", status: "invoiced", customerRef: "SHS/PO/2198", lines: [["tawa", 6], ["cooker", 8], ["kadhai", 6], ["glass", 12], ["hb", 4, 749.5]] },
  { id: "SO-1088", customer: "c3", godown: "bhw", at: "2026-11-23 09:05", status: "draft", notes: "Deliver to Vashi store before 11 AM.", lines: [["cooker", 4], ["kadhai", 2], ["glass", 10, 362]] },
  // Four small unpaid November invoices: with SO-1083/1086/1087 they make the ₹1,32,914 "not yet due".
  { id: "SO-1080", customer: "c8", godown: "bhw", at: "2026-11-19 16:30", status: "invoiced", lines: [["scrub", 6], ["peeler", 16]] },
  { id: "SO-1081", customer: "c5", godown: "bhw", at: "2026-11-20 15:10", status: "invoiced", lines: [["scrub", 5], ["peeler", 15]] },
  { id: "SO-1077", customer: "c9", godown: "bhw", at: "2026-11-21 11:40", status: "invoiced", lines: [["jar", 6], ["peeler", 10]] },
  // grand total fitted so the four small invoices total exactly ₹7,244.00
  { id: "SO-1078", customer: "c10", godown: "and", at: "2026-11-22 12:05", status: "invoiced", lines: [["jar", 4], ["peeler", 5], ["scrub", 4]], fitGrandTo: 7244 },
];

/* ================================================================== */
/* Transfers and adjustments                                           */
/* ================================================================== */

interface TRSpec {
  id: string;
  key: string;
  from: ID;
  to: ID;
  qty: number;
  at: string;
  note?: string;
}

const TRANSFERS: TRSpec[] = [
  { id: "TR-0301", key: "glass", from: "bhw", to: "and", qty: 40, at: "2026-08-20 17:10" },
  { id: "TR-0302", key: "set", from: "bhw", to: "and", qty: 8, at: "2026-09-04 16:40" },
  { id: "TR-0303", key: "chimney", from: "bhw", to: "and", qty: 6, at: "2026-09-15 17:20", note: "Display units for the city counter" },
  { id: "TR-0304", key: "trolley", from: "bhw", to: "and", qty: 6, at: "2026-09-29 16:30" },
  { id: "TR-0305", key: "bone", from: "bhw", to: "and", qty: 4, at: "2026-10-06 17:10" },
  { id: "TR-0306", key: "mop", from: "bhw", to: "and", qty: 15, at: "2026-10-14 16:30" },
  { id: "TR-0307", key: "kettle", from: "bhw", to: "and", qty: 10, at: "2026-10-22 17:45", note: "Diwali demand at the city counter" },
  { id: "TR-0308", key: "mop", from: "bhw", to: "and", qty: 20, at: "2026-11-04 16:40" },
  { id: "TR-0309", key: "airtight", from: "bhw", to: "and", qty: 32, at: "2026-11-09 17:05" },
  { id: "TR-0310", key: "kettle", from: "and", to: "bhw", qty: 12, at: "2026-11-12 17:05", note: "Bulk order from Bhiwandi" },
  { id: "TR-0311", key: "glass", from: "bhw", to: "and", qty: 30, at: "2026-11-17 16:20" },
  { id: "TR-0312", key: "tawa", from: "bhw", to: "and", qty: 4, at: "2026-11-19 17:02", note: "Andheri had none" },
];

interface ADJSpec {
  key: string;
  godown: ID;
  qty: number;
  reason: AdjustmentReason;
  note?: string;
  at: string;
}

const ADJUSTMENTS: ADJSpec[] = [
  { key: "mop", godown: "and", qty: 2, reason: "Count correction", note: "Monthly count", at: "2026-10-16 18:00" },
  { key: "kettle", godown: "bhw", qty: -1, reason: "Lost", note: "Missing after the Diwali rush", at: "2026-10-30 18:20" },
  // November: −₹2,100 at cost in total
  { key: "tawa", godown: "bhw", qty: -1, reason: "Damaged", note: "coating chipped", at: "2026-11-10 09:48" },
  { key: "dish", godown: "bhw", qty: -1, reason: "Damaged", note: "Bent frame", at: "2026-11-13 17:30" },
  { key: "ladle", godown: "bhw", qty: -1, reason: "Lost", note: "Short in carton", at: "2026-11-16 18:10" },
  { key: "jar", godown: "and", qty: -3, reason: "Damaged", note: "Broken in handling", at: "2026-11-22 11:05" },
];

/* ================================================================== */
/* Generated sales                                                     */
/* ================================================================== */

interface Segment {
  from: Date;
  to: Date;
  /** generated invoice count */
  invoices: number;
}

const SEGMENTS: Segment[] = [
  { from: at("2026-08-01 10:00"), to: at("2026-08-24 19:00"), invoices: 6 },
  { from: at("2026-08-25 10:00"), to: at("2026-09-30 19:00"), invoices: 14 },
  { from: at("2026-10-01 10:00"), to: at("2026-10-22 19:00"), invoices: 13 },
  { from: at("2026-10-26 10:00"), to: at("2026-10-31 19:00"), invoices: 9 },
  { from: at("2026-11-01 10:00"), to: at("2026-11-22 19:00"), invoices: 22 },
];

/** Customer rotation per segment (generated invoices). Rao only buys early. */
const ROTATION = ["c6", "c1", "c4", "c2", "c3", "c8", "c9", "c5", "c10", "c1", "c6", "c4", "c3", "c2", "c7"];
const NOV_ROTATION = ["c6", "c1", "c4", "c2", "c3", "c8", "c9", "c5", "c10", "c1", "c6"];

/** Weekday weight for invoice dates (Mon … Sun) — Mondays busiest, Sundays quiet. */
const WEEKDAY_WEIGHT = [1.35, 0.95, 1.15, 0.95, 1.1, 1.0, 0.25];

function invoiceDates(seg: Segment, n: number, rand: () => number): Date[] {
  const days: Date[] = [];
  for (let t = seg.from.getTime(); t <= seg.to.getTime(); t += DAY) days.push(new Date(t));
  const weights = days.map((d) => WEEKDAY_WEIGHT[(new Date(d.getTime() + 5.5 * 3600e3).getUTCDay() + 6) % 7]!);
  const total = weights.reduce((a, b) => a + b, 0);
  const out: Date[] = [];
  let cum = 0;
  let k = 0;
  for (let i = 0; i < days.length && k < n; i++) {
    cum += weights[i]!;
    while (k < n && cum / total >= (k + 0.5) / n) {
      const base = days[i]!;
      const ist = new Date(base.getTime() + 5.5 * 3600e3);
      const y = ist.getUTCFullYear(), m = ist.getUTCMonth(), d = ist.getUTCDate();
      const hour = 10 + Math.floor(rand() * 8);
      const minute = Math.floor(rand() * 60);
      out.push(new Date(Date.UTC(y, m, d, hour, minute) - 5.5 * 3600e3));
      k++;
    }
  }
  while (out.length < n) out.push(new Date(seg.to.getTime() - (n - out.length) * 3600e3));
  return out.sort((a, b) => a.getTime() - b.getTime());
}

function segmentOf(d: Date): number {
  return SEGMENTS.findIndex((s) => d >= new Date(s.from.getTime() - 10 * 3600e3) && d <= new Date(s.to.getTime() + 5 * 3600e3));
}

/** Units of each item already taken by fixed documents, per segment. */
function fixedUnits(): number[][] {
  const out = ITEMS.map(() => [0, 0, 0, 0, 0]);
  for (const so of FIXED_SALES) {
    if (so.status === "draft" || so.status === "cancelled-draft") continue;
    const seg = segmentOf(at(so.at));
    if (seg < 0) continue;
    for (const [key, qty] of so.lines) out[IDX.get(key)!]![seg]! += qty;
  }
  return out;
}

/** Spread each item's remaining units over the segment's invoices, ~6 items per invoice. */
function generateSales(rand: () => number, priceFactor: Record<Category, number>): SOSpec[] {
  const fixed = fixedUnits();
  const out: SOSpec[] = [];
  SEGMENTS.forEach((seg, si) => {
    const dates = invoiceDates(seg, seg.invoices, rand);
    const rotation = si === 4 ? NOV_ROTATION : ROTATION;
    const docs: SOSpec[] = dates.map((d, k) => {
      const customer = rotation[(k + si * 3) % rotation.length]!;
      return {
        id: "",
        customer,
        godown: ANDHERI_CUSTOMERS.has(customer) ? "and" : "bhw",
        at: d.toISOString(),
        status: "paid",
        lines: [],
        generated: true,
      };
    });
    ITEMS.forEach((it, ii) => {
      let units = it.sales[si]! - fixed[ii]![si]!;
      if (units <= 0) return;
      // choose which invoices carry this item: a stride so each invoice gets ~6 items
      const carriers: number[] = [];
      const stride = Math.max(1, Math.round(docs.length / Math.min(docs.length, Math.max(1, Math.ceil(units / 3)))));
      for (let k = ii % stride; k < docs.length; k += stride) carriers.push(k);
      if (!carriers.length) carriers.push(ii % docs.length);
      const per = carriers.map((_, j) => Math.floor((units * (j + 1)) / carriers.length) - Math.floor((units * j) / carriers.length));
      carriers.forEach((k, j) => {
        if (per[j]! <= 0) return;
        const price = Math.round(it.sell * (si === 4 ? priceFactor[it.category] : 1));
        docs[k]!.lines.push([it.key, per[j]!, price]);
      });
      units = 0;
    });
    // an invoice the stride left empty takes one unit from the fullest line in the segment
    for (const doc of docs) {
      if (doc.lines.length) continue;
      const donor = docs.flatMap((d) => d.lines.map((l) => ({ d, l }))).filter((x) => x.l[1] > 1).sort((a, b) => b.l[1] - a.l[1])[0];
      if (!donor) continue;
      donor.l[1] -= 1;
      doc.lines.push([donor.l[0], 1, donor.l[2]]);
    }
    out.push(...docs.filter((d) => d.lines.length > 0));
  });
  return out;
}

/* ================================================================== */
/* Lightweight plan arithmetic (used for calibration before replay)    */
/* ================================================================== */

const toISO = (s: string) => (s.includes("T") ? s : at(s).toISOString());

interface PlanMove {
  key: string;
  qty: number;
  at: number;
  kind: "in" | "out" | "rev" | "adj";
}

function planMoves(pos: POSpec[], sales: SOSpec[]): PlanMove[] {
  const moves: PlanMove[] = [];
  for (const po of pos) {
    if (!po.received) continue;
    const t = new Date(toISO(po.received)).getTime();
    for (const [key, qty] of po.lines) moves.push({ key, qty, at: t, kind: "in" });
  }
  for (const so of sales) {
    if (so.status === "draft" || so.status === "cancelled-draft") continue;
    const t = new Date(toISO(so.at)).getTime();
    for (const [key, qty] of so.lines) moves.push({ key, qty: -qty, at: t, kind: "out" });
    if (so.status === "cancelled-invoice") {
      const c = new Date(toISO(so.cancelled!)).getTime();
      for (const [key, qty] of so.lines) moves.push({ key, qty, at: c, kind: "rev" });
    }
  }
  for (const a of ADJUSTMENTS) moves.push({ key: a.key, qty: a.qty, at: at(a.at).getTime(), kind: "adj" });
  return moves.sort((a, b) => a.at - b.at);
}

/** FIFO aging of remaining stock, item by item (transfers don't change lots). */
function planAging(pos: POSpec[], sales: SOSpec[]): number[] {
  const moves = planMoves(pos, sales);
  const buckets = [0, 0, 0, 0];
  for (const it of ITEMS) {
    const mine = moves.filter((m) => m.key === it.key);
    const finalQty = it.stock[0] + it.stock[1];
    const opening = finalQty - mine.reduce((a, m) => a + m.qty, 0);
    const lots: { at: number; qty: number }[] = opening > 0 ? [{ at: OPENING_AT.getTime(), qty: opening }] : [];
    for (const m of mine) {
      if (m.qty > 0) lots.push({ at: m.at, qty: m.qty });
      else {
        let need = -m.qty;
        while (need > 0 && lots.length) {
          const take = Math.min(lots[0]!.qty, need);
          lots[0]!.qty -= take;
          need -= take;
          if (lots[0]!.qty === 0) lots.shift();
        }
      }
    }
    for (const lot of lots) {
      const age = (NOW.getTime() - lot.at) / DAY;
      const i = age <= 30 ? 0 : age <= 60 ? 1 : age <= 90 ? 2 : 3;
      buckets[i]! += lot.qty * it.cost;
    }
  }
  return buckets;
}

const subOf = (lines: LineSpec[]) => lines.reduce((a, [key, qty, price]) => a + qty * (price ?? spec(key).sell), 0);
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const grandOf = (lines: LineSpec[]) => {
  const sub = r2(subOf(lines));
  return r2(sub + r2(sub * 0.18));
};

function invoicedIn(sales: SOSpec[], from: Date, to: Date) {
  return sales.filter((so) => {
    if (!(so.status === "invoiced" || so.status === "paid")) return false;
    const t = new Date(toISO(so.at));
    return t >= from && t < to;
  });
}

/** Solve a·x + b·y = target for small integers (|x|,|y| ≤ lim). */
function solve2(a: number, b: number, target: number, lim = 400): [number, number] | null {
  let best: [number, number] | null = null;
  for (let x = -lim; x <= lim; x++) {
    const rest = target - a * x;
    if (rest % b !== 0) continue;
    const y = rest / b;
    if (Math.abs(y) > lim) continue;
    if (!best || Math.abs(x) + Math.abs(y) < Math.abs(best[0]) + Math.abs(best[1])) best = [x, y];
  }
  return best;
}

function bumpPOLine(pos: POSpec[], poId: string, key: string, delta: number) {
  const po = pos.find((p) => p.id === poId)!;
  const line = po.lines.find((l) => l[0] === key)!;
  line[1] += delta;
  if (line[1] < 1) throw new Error(`Seed calibration: ${poId}/${key} would go below 1`);
}

/** POs whose quantities are fixed (visible in the docs/mockups, or received in November). */
const FROZEN_POS = new Set(["PO-2035", "PO-2036", "PO-2037", "PO-2038", "PO-2039", "PO-2040", "PO-2041", "PO-2042", "PO-2043", "PO-2044"]);

/**
 * Item-level running stock must never go negative. Where it would, trim receipts that FIFO
 * fully consumes anyway (older than the stock still on hand), so the aging is unchanged.
 */
function shrinkConsumedLots(pos: POSpec[], sales: SOSpec[]) {
  for (const it of ITEMS) {
    for (let guard = 0; guard < 40; guard++) {
      const moves = planMoves(pos, sales).filter((m) => m.key === it.key);
      const finalQty = it.stock[0] + it.stock[1];
      const total = moves.reduce((a, m) => a + m.qty, 0);
      // balance just before each move = final − net(after)
      let after = total;
      let worst = 0;
      let worstAt = 0;
      for (const m of moves) {
        const bal = finalQty - after; // before this move
        if (bal < worst) {
          worst = bal;
          worstAt = m.at;
        }
        after -= m.qty;
      }
      const opening = finalQty - total;
      if (opening < worst) {
        worst = opening;
        worstAt = OPENING_AT.getTime();
      }
      if (worst >= 0) break;
      // remaining (newest finalQty units) → which lots are fully consumed
      const lots = pos
        .filter((p) => p.received && !FROZEN_POS.has(p.id))
        .flatMap((p) => p.lines.filter((l) => l[0] === it.key).map((l) => ({ p, l, t: new Date(toISO(p.received!)).getTime() })))
        .filter((x) => x.t >= worstAt)
        .sort((a, b) => a.t - b.t);
      // newest-first remaining coverage
      const allIn = pos
        .filter((p) => p.received)
        .flatMap((p) => p.lines.filter((l) => l[0] === it.key).map((l) => ({ l, t: new Date(toISO(p.received!)).getTime() })))
        .sort((a, b) => b.t - a.t);
      let rem = finalQty;
      const protectedLines = new Set<unknown>();
      for (const x of allIn) {
        if (rem <= 0) break;
        protectedLines.add(x.l);
        rem -= x.l[1];
      }
      const candidate = lots.find((x) => !protectedLines.has(x.l) && x.l[1] > 1);
      if (!candidate) throw new Error(`Seed: ${it.key} goes ${worst} below zero and no receipt can be trimmed`);
      candidate.l[1] = Math.max(1, candidate.l[1] + worst);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Godown balancing: each godown's running stock must stay ≥ 0          */
/* ------------------------------------------------------------------ */

const GI = { bhw: 0, and: 1 } as Record<string, number>;

/** Per-item timeline of [time, ΔAndheri, Δtotal], sorted. */
function godownDeltas(key: string, pos: POSpec[], sales: SOSpec[], transfers: TRSpec[]) {
  const ev: { t: number; dA: number; dI: number }[] = [];
  for (const p of pos) {
    if (!p.received) continue;
    const t = new Date(toISO(p.received)).getTime();
    for (const [k, q] of p.lines) if (k === key) ev.push({ t, dA: GI[p.godown] ? q : 0, dI: q });
  }
  for (const so of sales) {
    if (so.status === "draft" || so.status === "cancelled-draft") continue;
    const t = new Date(toISO(so.at)).getTime();
    const isA = GI[so.godown] === 1;
    for (const [k, q] of so.lines) {
      if (k !== key) continue;
      ev.push({ t, dA: isA ? -q : 0, dI: -q });
      if (so.status === "cancelled-invoice") ev.push({ t: new Date(toISO(so.cancelled!)).getTime(), dA: isA ? q : 0, dI: q });
    }
  }
  for (const tr of transfers) if (tr.key === key) ev.push({ t: new Date(toISO(tr.at)).getTime(), dA: tr.to === "and" ? tr.qty : -tr.qty, dI: 0 });
  for (const a of ADJUSTMENTS) if (a.key === key) ev.push({ t: at(a.at).getTime(), dA: GI[a.godown] ? a.qty : 0, dI: a.qty });
  return ev.sort((a, b) => a.t - b.t);
}

/** States (balance just after each event, plus the opening) for one item: [t, A, I]. */
function godownStates(it: ItemSpec, ev: { t: number; dA: number; dI: number }[]) {
  let A = it.stock[1];
  let I = it.stock[0] + it.stock[1];
  const out: { t: number; A: number; I: number }[] = [];
  for (let i = ev.length - 1; i >= 0; i--) {
    out.push({ t: ev[i]!.t, A, I });
    A -= ev[i]!.dA;
    I -= ev[i]!.dI;
  }
  out.push({ t: OPENING_AT.getTime(), A, I });
  return out.reverse();
}

/**
 * November: where a godown would dip below zero, move units of the item between generated
 * invoices of the two godowns (same item, same price — totals don't change).
 */
function balanceNovemberSales(pos: POSpec[], sales: SOSpec[], frozenLines: Set<unknown>) {
  const from = at("2026-10-31 17:30").getTime();
  const errors: string[] = [];
  for (const it of ITEMS) {
    for (let guard = 0; guard < 300; guard++) {
      const all = godownStates(it, godownDeltas(it.key, pos, sales, TRANSFERS));
      const firstIn = all.findIndex((s) => s.t >= from);
      const states = firstIn < 0 ? all.slice(-1) : all.slice(Math.max(0, firstIn - 1));
      const bad = [...states].reverse().find((s) => s.A < 0 || s.A > s.I);
      if (!bad) break;
      const andShort = bad.A < 0;
      const need = andShort ? -bad.A : bad.A - bad.I;
      // November invoices only (they share one price per item)
      const tOf = (s: SOSpec) => new Date(toISO(s.at)).getTime();
      const nov = sales.filter((s) => s.generated && tOf(s) >= NOV_1.getTime());
      const short = andShort ? "and" : "bhw";
      const carries = (s: SOSpec) => s.lines.some((l) => l[0] === it.key && l[1] > 0 && !frozenLines.has(l));
      const taker = [...nov].reverse().find((s) => s.godown === short && tOf(s) > bad.t);
      // from the other godown after the dip; else the other godown earlier; else this godown before the dip
      const giver =
        nov.find((s) => s.godown !== short && tOf(s) > bad.t && carries(s)) ??
        [...nov].reverse().find((s) => s.godown !== short && carries(s)) ??
        nov.find((s) => s.godown === short && tOf(s) <= bad.t && carries(s));
      if (!giver || !taker) {
        errors.push(`${it.sku} ${andShort ? "Andheri" : "Bhiwandi"} short by ${need} on ${new Date(bad.t + 5.5 * 3600e3).toISOString().slice(0, 16)}`);
        break;
      }
      const gl = giver.lines.find((l) => l[0] === it.key && l[1] > 0 && !frozenLines.has(l))!;
      const m = Math.min(need, gl[1]);
      gl[1] -= m;
      if (gl[1] === 0) giver.lines.splice(giver.lines.indexOf(gl), 1);
      const tl = taker.lines.find((l) => l[0] === it.key && !frozenLines.has(l));
      if (tl) tl[1] += m;
      else taker.lines.push([it.key, m, gl[2]]);
    }
  }
  if (errors.length) throw new Error(`Seed: cannot balance November → ${errors.join("; ")}`);
}

/**
 * Before November: transfers between the godowns (at 5:30 PM on working days) keep both
 * godowns non-negative. Chosen lazily, so only the transfers that are needed get made.
 */
function balanceTransfers(pos: POSpec[], sales: SOSpec[]): TRSpec[] {
  const cands: number[] = [];
  for (let t = at("2026-08-03 17:30").getTime(); t <= at("2026-10-31 17:30").getTime(); t += DAY) {
    const wd = new Date(t + 5.5 * 3600e3).getUTCDay();
    if (wd !== 0) cands.push(t);
  }
  const auto: TRSpec[] = [];
  for (const it of ITEMS) {
    const states = godownStates(it, godownDeltas(it.key, pos, sales, TRANSFERS));
    // blocks: index 0 = before first candidate, k = after cands[k-1]
    const nb = cands.length + 1;
    const lo = new Array<number>(nb).fill(-Infinity);
    const hi = new Array<number>(nb).fill(Infinity);
    // every block is bound by the state it starts in (carried over) and by each state inside it
    let si = 0;
    let carried = states[0]!;
    for (let k = 0; k < nb; k++) {
      const end = k < cands.length ? cands[k]! : Infinity;
      const bind = (s: { A: number; I: number }) => {
        lo[k] = Math.max(lo[k]!, s.A - s.I);
        hi[k] = Math.min(hi[k]!, s.A);
      };
      bind(carried);
      while (si < states.length && states[si]!.t < end) {
        carried = states[si]!;
        bind(carried);
        si++;
      }
    }
    if (lo[nb - 1]! > 0 || hi[nb - 1]! < 0) throw new Error(`Seed: ${it.sku} unbalanced after 31 Oct`);
    const X = new Array<number>(nb).fill(0);
    for (let k = nb - 2; k >= 0; k--) {
      const prev = X[k + 1]!;
      if (prev >= lo[k]! && prev <= hi[k]!) {
        X[k] = prev;
        continue;
      }
      // widest look-back window that stays feasible, then the value in it nearest to prev
      let L = lo[k]!, H = hi[k]!;
      for (let j = k - 1; j >= 0; j--) {
        const nl = Math.max(L, lo[j]!), nh = Math.min(H, hi[j]!);
        if (nl > nh) break;
        L = nl;
        H = nh;
      }
      if (L > H) throw new Error(`Seed: cannot balance ${it.sku} between godowns`);
      X[k] = Math.min(H, Math.max(L, prev));
    }
    for (let k = 0; k < cands.length; k++) {
      const q = X[k]! - X[k + 1]!;
      if (!q) continue;
      const when = new Date(cands[k]!).toISOString();
      auto.push({ id: "", key: it.key, from: q > 0 ? "bhw" : "and", to: q > 0 ? "and" : "bhw", qty: Math.abs(q), at: when });
    }
  }
  return auto;
}

/** Annualised cost of sales ÷ average daily stock value over the last 90 days (as analytics.turnover). */
function planTurnover(pos: POSpec[], sales: SOSpec[]): number {
  const from = NOW.getTime() - 90 * DAY;
  const moves = planMoves(pos, sales);
  let cogs = 0;
  for (const m of moves) if ((m.kind === "out" || m.kind === "rev") && m.at >= from && m.at < NOW.getTime()) cogs -= m.qty * spec(m.key).cost;
  const qty = new Map<string, number>();
  for (const it of ITEMS) qty.set(it.key, it.stock[0] + it.stock[1]);
  for (const m of moves) qty.set(m.key, qty.get(m.key)! - m.qty); // → opening
  let i = 0;
  let total = 0;
  for (let d = 1; d <= 90; d++) {
    const t = from + d * DAY;
    while (i < moves.length && moves[i]!.at < t) {
      qty.set(moves[i]!.key, qty.get(moves[i]!.key)! + moves[i]!.qty);
      i++;
    }
    let v = 0;
    for (const it of ITEMS) v += qty.get(it.key)! * it.cost;
    total += v;
  }
  return (cogs * (365 / 90)) / (total / 90);
}

/** Received lots (not frozen, in the 90-day window, before November) that FIFO has fully sold. */
function consumedLots(pos: POSpec[], sales: SOSpec[]) {
  const from = NOW.getTime() - 90 * DAY;
  const moves = planMoves(pos, sales);
  const out: { line: [string, number, number?]; t: number }[] = [];
  for (const it of ITEMS) {
    // the oldest lot still (partly) on hand
    let rem = it.stock[0] + it.stock[1];
    let cutoff = -Infinity;
    for (const m of moves.filter((x) => x.key === it.key && x.qty > 0).sort((a, b) => b.at - a.at)) {
      if (rem <= 0) break;
      rem -= m.qty;
      cutoff = m.at;
    }
    if (rem > 0) cutoff = OPENING_AT.getTime();
    for (const p of pos) {
      if (!p.received || FROZEN_POS.has(p.id)) continue;
      const t = new Date(toISO(p.received)).getTime();
      if (t < from || t >= cutoff) continue;
      for (const l of p.lines) if (l[0] === it.key && l[1] > 1) out.push({ line: l, t });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Pre-November transfers are numbered in date order so they end at TR-0307; November keeps TR-0308…0312. */
function numberTransfers(all: TRSpec[]): TRSpec[] {
  const sorted = all.map((t) => ({ ...t })).sort((a, b) => toISO(a.at).localeCompare(toISO(b.at)));
  const early = sorted.filter((t) => new Date(toISO(t.at)) < NOV_1);
  early.forEach((t, i) => (t.id = `TR-${String(307 - early.length + 1 + i).padStart(4, "0")}`));
  return sorted;
}

/* ================================================================== */
/* Calibration                                                         */
/* ================================================================== */

/** Business.md §10.3 targets */
export const TARGETS = {
  novReceivedAtCost: 456631,
  novInvoiceCost: 408108,
  novNet: 580441,
  aging: [712400, 546300, 308750, 275200],
  margins: { Cookware: 0.31, Tableware: 0.33, Appliances: 0.23, Storage: 0.3, Cleaning: 0.32 } as Record<Category, number>,
  octSameDaysTotal: 609361,
};

function calibrate() {
  const pos: POSpec[] = PURCHASES.map((p) => ({ ...p, lines: p.lines.map((l) => [...l] as [string, number, number?]) }));
  const rand = rng(20261123);

  /* 1 · November received at cost = ₹4,56,631 (PO-2035 Peeler and Ladle lines) */
  const novIn = () =>
    pos
      .filter((p) => p.received && new Date(toISO(p.received)) >= NOV_1)
      .reduce((a, p) => a + p.lines.reduce((s, [k, q]) => s + q * spec(k).cost, 0), 0);
  {
    const d = TARGETS.novReceivedAtCost - novIn();
    if (d !== 0) {
      const sol = solve2(27, 400, d);
      if (!sol) throw new Error(`Seed: cannot calibrate November receipts (${d})`);
      bumpPOLine(pos, "PO-2035", "peeler", sol[0]);
      bumpPOLine(pos, "PO-2035", "ladle", sol[1]);
    }
  }

  /* 2 · Sales: generate once at list prices, then calibrate in place */
  const factor: Record<Category, number> = { Cookware: 1, Tableware: 1, Appliances: 1, Storage: 1, Cleaning: 1 };
  const sales: SOSpec[] = [
    ...FIXED_SALES.map((s) => ({ ...s, lines: s.lines.map((l) => [...l] as LineSpec) })),
    ...generateSales(rand, factor),
  ];
  const novDocs = () => invoicedIn(sales, NOV_1, NOW);
  const novCost = () => novDocs().reduce((a, so) => a + so.lines.reduce((s, [k, q]) => s + q * spec(k).cost, 0), 0);
  const genNov = () => sales.filter((s) => s.generated && new Date(toISO(s.at)) >= NOV_1);

  // 2a · the four small unpaid invoices total exactly ₹7,244.00 incl. GST (fit SO-1078's last line)
  {
    const fit = sales.find((s) => s.fitGrandTo)!;
    const others = sales.filter((s) => ["SO-1077", "SO-1080", "SO-1081"].includes(s.id));
    const need = r2(fit.fitGrandTo! - others.reduce((a, so) => a + grandOf(so.lines), 0));
    // the last line's price does the work; the one before moves by a few paise when GST rounding needs it
    const line = fit.lines[fit.lines.length - 1]!;
    const prev = fit.lines[fit.lines.length - 2]!;
    const prevBase = prev[2] ?? spec(prev[0]).sell;
    let done = false;
    for (let q = 0; q <= 10 && !done; q++) {
      for (const sign of q ? [1, -1] : [1]) {
        prev[2] = r2(prevBase + (sign * q) / 100);
        const rest = subOf(fit.lines.slice(0, -1));
        const approx = (need / 1.18 - rest) / line[1];
        for (let paise = -300; paise <= 300 && !done; paise++) {
          line[2] = r2(approx + paise / 100);
          if (Math.abs(grandOf(fit.lines) - need) < 0.005) done = true;
        }
        if (done) break;
      }
    }
    if (!done) throw new Error("Seed: cannot fit the small unpaid invoices to ₹7,244");
    if (prev[2] === spec(prev[0]).sell) prev.splice(2, 1);
  }

  // 2b · a one-unit Chimney line on the second-to-last generated November invoice; its price absorbs rounding
  const flexDoc = genNov().at(-2)!;
  {
    const own = flexDoc.lines.find((l) => l[0] === "chimney");
    if (own && own[1] > 1) own[1] -= 1;
    else if (!own) {
      const donor = genNov().find((s) => s !== flexDoc && s.lines.some((l) => l[0] === "chimney" && l[1] > 1));
      if (!donor) throw new Error("Seed: no chimney line to split");
      donor.lines.find((l) => l[0] === "chimney")![1] -= 1;
    } else flexDoc.lines.splice(flexDoc.lines.indexOf(own), 1);
    flexDoc.lines.push(["chimney", 1, spec("chimney").sell]);
  }
  const flexLine = flexDoc.lines[flexDoc.lines.length - 1]!;

  // 2c · November invoice cost = ₹4,08,108 — a few cheap units (Peeler ₹27, Scrub ₹95, Jar ₹140, Glass ₹260)
  //      on the last generated invoice; the smallest change that keeps every line ≥ 1
  {
    const target = genNov().at(-1)!;
    // gather some Peeler and Scrub units onto this invoice so the change can go either way
    for (const key of ["peeler", "scrub"]) {
      for (const donor of genNov()) {
        if (donor === target) continue;
        const have = target.lines.find((l) => l[0] === key)?.[1] ?? 0;
        if (have >= 20) break;
        const dl = donor.lines.find((l) => l[0] === key);
        if (!dl) continue;
        const m = Math.min(dl[1], 20 - have);
        dl[1] -= m;
        if (dl[1] === 0) donor.lines.splice(donor.lines.indexOf(dl), 1);
        const tl = target.lines.find((l) => l[0] === key);
        if (tl) tl[1] += m;
        else target.lines.push([key, m, spec(key).sell]);
      }
    }
    const d = TARGETS.novInvoiceCost - novCost();
    if (d !== 0) {
      const keys = ["peeler", "scrub", "jar", "glass"] as const;
      const has = (k: string) => target.lines.find((l) => l[0] === k)?.[1] ?? 0;
      const range = (k: string, hi: number) => {
        const lo = has(k) > 0 ? -(has(k) - 1) : 0;
        return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
      };
      let best: number[] | null = null;
      for (const j of range("jar", 3))
        for (const g of range("glass", 3))
          for (const y of range("scrub", 60)) {
            const rest = d - j * 140 - g * 260 - y * 95;
            if (rest % 27 !== 0) continue;
            const x = rest / 27;
            if (x < (has("peeler") > 0 ? -(has("peeler") - 1) : 0) || x > 80) continue;
            const sol = [x, y, j, g];
            const cost = (v: number[]) => v.reduce((a, b) => a + Math.abs(b), 0);
            if (!best || cost(sol) < cost(best)) best = sol;
          }
      if (!best) throw new Error(`Seed: cannot calibrate November cost (${d})`);
      keys.forEach((key, i) => {
        const delta = best![i]!;
        if (!delta) return;
        const line = target.lines.find((l) => l[0] === key);
        if (line) line[1] += delta;
        else target.lines.push([key, delta, spec(key).sell]);
      });
    }
  }

  // 2d · category margins + November net: a price factor per category on generated November lines,
  //      each category's net scaled so the total is exactly ₹5,80,441
  {
    const agg = new Map<Category, { fixedNet: number; genList: number; cost: number }>();
    for (const so of novDocs()) {
      for (const line of so.lines) {
        const [k, q, p] = line;
        const it = spec(k);
        const a = agg.get(it.category) ?? { fixedNet: 0, genList: 0, cost: 0 };
        a.cost += q * it.cost;
        if (so.generated && line !== flexLine) a.genList += q * it.sell;
        else a.fixedNet += q * (p ?? it.sell);
        agg.set(it.category, a);
      }
    }
    const ideal = [...agg].map(([cat, a]) => ({ cat, a, net: a.cost / (1 - TARGETS.margins[cat]) }));
    const scale = TARGETS.novNet / ideal.reduce((x, i) => x + i.net, 0);
    for (const { cat, a, net } of ideal) factor[cat] = a.genList > 0 ? (net * scale - a.fixedNet) / a.genList : 1;
    for (const so of genNov()) {
      for (const line of so.lines) {
        if (line === flexLine) continue;
        const it = spec(line[0]);
        line[2] = Math.round(it.sell * factor[it.category]);
      }
    }
    const net = novDocs().reduce((a, so) => a + subOf(so.lines), 0);
    flexLine[2] = r2((flexLine[2] ?? spec("chimney").sell) + (TARGETS.novNet - net));
  }

  // 2d½ · Non-stick Tawa: units per week as in the item-detail chart (5, 4, 4, 7 · 10 · 6, 12, 9); 57 in 56 days
  {
    const tOf = (so: SOSpec) => new Date(toISO(so.at)).getTime();
    const tawaGen = (from: Date, to: Date) => sales.filter((so) => so.generated && tOf(so) >= from.getTime() && tOf(so) < to.getTime());
    // [from, to, units on generated invoices]; fixed documents supply the rest of each week
    const plan: [string, string, number][] = [
      ["2026-10-01 00:00", "2026-10-05 00:00", 5],
      ["2026-10-05 00:00", "2026-10-12 00:00", 4],
      ["2026-10-12 00:00", "2026-10-19 00:00", 4],
      ["2026-10-19 00:00", "2026-10-23 00:00", 7],
      ["2026-11-02 00:00", "2026-11-09 00:00", 6],
    ];
    const take = (from: Date, to: Date) => {
      let units = 0;
      let price: number | undefined;
      for (const so of tawaGen(from, to)) {
        const i = so.lines.findIndex((l) => l[0] === "tawa");
        if (i < 0) continue;
        units += so.lines[i]![1];
        price = so.lines[i]![2];
        if (so.lines.length > 1) so.lines.splice(i, 1);
        else throw new Error("Seed: an invoice holds only Tawa");
      }
      return { units, price };
    };
    // September 28–30 sells no Tawa (the 8-week chart starts on 28 Sep): move those units earlier in September
    const lateSep = take(at("2026-09-28 00:00"), at("2026-10-01 00:00"));
    if (lateSep.units) {
      const host = tawaGen(at("2026-09-14 00:00"), at("2026-09-28 00:00")).find((so) => so.lines.length > 0)!;
      host.lines.push(["tawa", lateSep.units, lateSep.price]);
    }
    const oct = take(at("2026-10-01 00:00"), at("2026-10-23 00:00"));
    const nov = take(at("2026-11-01 00:00"), at("2026-11-23 00:00"));
    const octWant = plan.slice(0, 4).reduce((a, w) => a + w[2], 0);
    if (oct.units !== octWant || nov.units !== plan[4]![2]) throw new Error(`Seed: Tawa plan expects ${octWant}/${plan[4]![2]} generated units, got ${oct.units}/${nov.units}`);
    for (const [f, t, units] of plan) {
      const docs = tawaGen(at(f), at(t));
      if (!docs.length) throw new Error(`Seed: no invoice between ${f} and ${t} for the Tawa`);
      const price = f.startsWith("2026-11") ? nov.price : oct.price;
      docs[Math.floor(docs.length / 2)]!.lines.push(["tawa", units, price]);
    }
  }

  // 2e · October 1–23 (same days as November so far) total incl. GST for the +12.4% comparison
  {
    // one small price factor on the generated October lines (whole rupees), then paise on a single line
    const octDocs = invoicedIn(sales, OCT_1, OCT_23_0930);
    const gen = octDocs.filter((so) => so.generated);
    const fixedTotal = octDocs.filter((so) => !so.generated).reduce((a, so) => a + grandOf(so.lines), 0);
    const genList = gen.reduce((a, so) => a + subOf(so.lines), 0);
    const k = (TARGETS.octSameDaysTotal - fixedTotal) / 1.18 / genList;
    for (const so of gen) for (const l of so.lines) l[2] = Math.round((l[2] ?? spec(l[0]).sell) * k);
    const total = () => octDocs.reduce((a, so) => a + grandOf(so.lines), 0);
    const line = gen.at(-1)!.lines.find((l) => l[1] === 1) ?? gen.at(-1)!.lines[0]!;
    const approx = line[2]! + (TARGETS.octSameDaysTotal - total()) / 1.18 / line[1];
    let ok = false;
    for (let paise = -300; paise <= 300 && !ok; paise++) {
      line[2] = r2(approx + paise / 100);
      ok = Math.abs(total() - TARGETS.octSameDaysTotal) < 0.005;
    }
    if (!ok) {
      // GST rounding can skip a paisa on a multi-unit line: settle for the nearest
      let best = line[2]!;
      for (let paise = -300; paise <= 300; paise++) {
        line[2] = r2(approx + paise / 100);
        if (Math.abs(total() - TARGETS.octSameDaysTotal) < Math.abs((() => { const c = line[2]; line[2] = best; const t = total(); line[2] = c; return t; })() - TARGETS.octSameDaysTotal)) best = line[2]!;
      }
      line[2] = best;
    }
  }

  /* 2f · Older, fully-consumed receipts are trimmed so stock never dips below zero (aging unchanged) */
  shrinkConsumedLots(pos, sales);

  /* 3 · FIFO aging buckets. Each boundary has a few "mover" lots: fully on hand, newer than a lot that is
   *     partly sold. Changing a mover's quantity moves value between its bucket and older ones; boundaries
   *     are fixed newest-first, so later steps never disturb an earlier one. Peeler (₹27) and Scrub (₹95)
   *     give single-rupee precision. */
  {
    const cum = (v: number[]) => [v[0]!, v[0]! + v[1]!, v[0]! + v[1]! + v[2]!];
    const tgt = cum(TARGETS.aging);
    // [PO, item, the older partly-sold lot that absorbs the change ("OPEN" = opening stock)]
    const movers: [string, string, string][][] = [
      // 0–30 | older
      [["PO-2034", "peeler", "PO-2014"], ["PO-2032", "scrub", "OPEN"], ["PO-2034", "tiffin", "PO-2031"], ["PO-2034", "set", "PO-2031"], ["PO-2032", "trolley", "PO-2019"]],
      // 31–60 | older
      [["PO-2027", "peeler", "PO-2014"], ["PO-2025", "scrub", "OPEN"], ["PO-2029", "mop", "PO-2021"], ["PO-2030", "hb", "PO-2015"], ["PO-2028", "glass", "PO-2024"]],
      // 61–90 | 90+
      [["PO-2023", "peeler", "PO-2014"], ["PO-2019", "scrub", "OPEN"], ["PO-2020", "hb", "PO-2015"], ["PO-2024", "mug", "OPEN"], ["PO-2022", "bone", "PO-2016"]],
    ];
    const qtyOf = (poId: string, key: string) => pos.find((p) => p.id === poId)!.lines.find((l) => l[0] === key)![1];
    /** Units still on hand from the absorbing lot: how far a mover may grow before that lot is used up. */
    const slackOf = (key: string, partial: string) => {
      const after = partial === "OPEN" ? 0 : new Date(toISO(pos.find((p) => p.id === partial)!.received!)).getTime();
      const newer = planMoves(pos, sales).filter((m) => m.key === key && m.qty > 0 && m.at > after).reduce((a, m) => a + m.qty, 0);
      const it = spec(key);
      return it.stock[0] + it.stock[1] - newer;
    };
    /** Smallest change (fewest units) with Σ deltaᵢ·costᵢ = d, each delta within [lo, hi]. */
    const search = (d: number, cost: number[], lo: number[], hi: number[]) => {
      let best: number[] | null = null;
      let bestN = Infinity;
      const v = new Array<number>(cost.length).fill(0);
      const rec = (i: number, rest: number, n: number) => {
        if (n >= bestN) return;
        if (i === cost.length - 1) {
          if (rest % cost[i]! !== 0) return;
          const x = rest / cost[i]!;
          if (x < lo[i]! || x > hi[i]!) return;
          const total = n + Math.abs(x);
          if (total < bestN) {
            bestN = total;
            v[i] = x;
            best = [...v];
          }
          return;
        }
        for (let x = lo[i]!; x <= hi[i]!; x++) {
          v[i] = x;
          rec(i + 1, rest - x * cost[i]!, n + Math.abs(x));
        }
        v[i] = 0;
      };
      // put the cheapest mover last: it is solved by division
      const order = cost.map((_, i) => i).sort((a, b) => cost[b]! - cost[a]!);
      const c2 = order.map((i) => cost[i]!), l2 = order.map((i) => lo[i]!), h2 = order.map((i) => hi[i]!);
      cost = c2; lo = l2; hi = h2;
      rec(0, d, 0);
      if (!best) return null;
      const out = new Array<number>(order.length).fill(0);
      order.forEach((orig, j) => (out[orig] = (best as number[])[j]!));
      return out;
    };
    const debug = (globalThis as { __SEED_DEBUG?: boolean }).__SEED_DEBUG;
    if (debug) console.log("aging before calibration", planAging(pos, sales), "targets", TARGETS.aging);
    for (let pass = 0; pass < 3; pass++) {
      for (let bd = 0; bd < 3; bd++) {
        const d = tgt[bd]! - cum(planAging(pos, sales))[bd]!;
        if (d === 0) continue;
        const ms = movers[bd]!;
        const cost = ms.map((m) => spec(m[1]).cost);
        const lo = ms.map((m) => Math.max(-25, 1 - qtyOf(m[0], m[1])));
        const hi = ms.map((m) => Math.min(25, slackOf(m[1], m[2]) - 1));
        const best = search(d, cost, lo, hi);
        if (!best) {
          if (debug) console.log(`aging boundary ${bd} off by ${d} lo ${lo} hi ${hi}`);
          continue;
        }
        if (debug) console.log(`pass ${pass} b${bd} d=${d} → ${best.join(",")}`);
        ms.forEach((m, i) => best[i] && bumpPOLine(pos, m[0], m[1], best[i]!));
      }
    }
    const got = cum(planAging(pos, sales));
    if (got.some((v, i) => v !== tgt[i])) throw new Error(`Seed: aging calibration missed (${planAging(pos, sales).join(", ")})`);
  }

  shrinkConsumedLots(pos, sales);

  /* 4 · Turnover 3.5× / 104 days: fully sold receipts in the window are made smaller, earliest first
   *     (that raises the stock carried earlier in the window; what is left on hand, and so the aging,
   *     does not change). One unit at a time near the end. */
  {
    const inBand = (t: number) => t <= 3.5266 && t > 3.4928;
    for (let guard = 0; guard < 4000 && !inBand(planTurnover(pos, sales)); guard++) {
      const t = planTurnover(pos, sales);
      if (t <= 3.4928) throw new Error(`Seed: turnover overshot (${t.toFixed(4)})`);
      const lots = consumedLots(pos, sales);
      if (!lots.length && (globalThis as { __SEED_DEBUG?: boolean }).__SEED_DEBUG) break;
      if (!lots.length) throw new Error(`Seed: turnover stuck at ${t.toFixed(4)} — nothing left to trim`);
      const lot = lots[0]!;
      const step = t - 3.51 > 0.15 ? Math.max(1, Math.floor((lot.line[1] - 1) / 2)) : 1;
      lot.line[1] -= step;
    }
    const debug = (globalThis as { __SEED_DEBUG?: boolean }).__SEED_DEBUG;
    if (debug) console.log("plan turnover", planTurnover(pos, sales).toFixed(4));
  }

  /* 5 · Godown balances: November swaps between generated invoices, then pre-November transfers */
  balanceNovemberSales(pos, sales, new Set([flexLine]));
  const autoTransfers = balanceTransfers(pos, sales);

  void rand;
  return { pos, sales, transfers: numberTransfers([...TRANSFERS, ...autoTransfers]) };
}

/* ================================================================== */
/* IDs, payment dates                                                  */
/* ================================================================== */

const RESERVED = new Set(FIXED_SALES.map((s) => Number(s.id.slice(3))));

function assignIdsAndPayments(sales: SOSpec[]) {
  const gen = sales.filter((s) => s.generated).sort((a, b) => toISO(a.at).localeCompare(toISO(b.at)));
  // Numbers free below 1089 not used by named documents; the latest ones take the gaps above 1070.
  const pool: number[] = [];
  for (let n = 1088; pool.length < gen.length && n > 900; n--) if (!RESERVED.has(n)) pool.push(n);
  pool.sort((a, b) => a - b);
  gen.forEach((s, i) => (s.id = `SO-${pool[i]}`));

  // Payment: Fresh/Sai (7 days) pay fastest, 30-day customers slowest; anything invoiced in November is
  // paid by 22 Nov. One factor stretches every delay so invoices paid in November average 11 days.
  const r = rng(77);
  const cap = at("2026-11-22 19:00").getTime();
  const base = gen.map((s) => {
    const credit = CUSTOMERS.find((c) => c.id === s.customer)!.creditDays;
    return { s, inv: new Date(toISO(s.at)).getTime(), days: credit <= 7 ? 3 + r() * 3 : credit >= 30 ? 14 + r() * 8 : 7 + r() * 6, f: 0.45 + r() * 0.5 };
  });
  const apply = (k: number) => {
    for (const b of base) {
      let paid = b.inv + b.days * k * DAY;
      if (paid >= cap) paid = Math.max(b.inv + 0.2 * DAY, Math.min(cap, b.inv + b.f * (cap - b.inv)));
      b.s.paid = new Date(Math.round(paid / 60e3) * 60e3).toISOString();
    }
  };
  const avgNov = () => {
    const paid = sales.filter((s) => s.status === "paid" && s.paid && new Date(toISO(s.paid)) >= NOV_1 && new Date(toISO(s.paid)) <= NOW);
    return paid.reduce((a, s) => a + (new Date(toISO(s.paid!)).getTime() - new Date(toISO(s.at)).getTime()) / DAY, 0) / paid.length;
  };
  let lo = 0.5, hi = 8;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    apply(mid);
    if (avgNov() < 11) lo = mid;
    else hi = mid;
  }
  apply((lo + hi) / 2);
  if (Math.abs(avgNov() - 11) > 0.05) throw new Error(`Seed: average days to pay is ${avgNov().toFixed(2)}`);
}

/* ================================================================== */
/* Replay                                                              */
/* ================================================================== */

type Action = { at: Date; order: number; run: (s: InventoryState) => Result; label: string };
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
    counters: { po: 2044, so: 1088, tr: 312, mv: 0, act: 0, item: ITEMS.length, adj: 0 },
  };
}

function must(r: Result, label: string): InventoryState {
  if (!r.ok) throw new Error(`Seed failed at ${label}: ${r.error.code} ${r.error.message}`);
  return r.state;
}

function verifyRunningBalances(effects: Effect[], net: Map<string, number>) {
  const problems: string[] = [];
  ITEMS.forEach((it, i) => {
    const itemId = `i${i + 1}`;
    GODOWNS.forEach((g, gi) => {
      const key = `${itemId}|${g.id}`;
      let bal = it.stock[gi]! - (net.get(key) ?? 0);
      let min = bal;
      for (const e of effects.filter((x) => `${x.itemId}|${x.godownId}` === key).sort((a, b) => a.at - b.at)) {
        bal += e.qty;
        min = Math.min(min, bal);
      }
      if (min < 0) problems.push(`${it.sku} ${g.code}: short by ${-min}`);
    });
  });
  if (problems.length) throw new Error(`Seed: running balance below zero → ${problems.join("; ")}`);
}

export function buildSeed(): InventoryState {
  const { pos, sales, transfers } = calibrate();
  assignIdsAndPayments(sales);

  const actions: Action[] = [];
  const effects: Effect[] = [];
  let order = 0;
  const push = (when: Date, label: string, run: Action["run"]) => actions.push({ at: when, order: order++, run, label });

  for (const po of pos) {
    const supplier = SUPPLIERS.find((s) => s.id === po.supplier)!;
    const lines = po.lines.map(([key, qty, c]) => ({ itemId: iid(key), qty, unitCost: c ?? spec(key).cost }));
    const ordered = at(po.ordered);
    const expected = po.expected
      ? at(po.expected)
      : (() => {
          const d = new Date(ordered.getTime() + supplier.leadTimeDays * DAY);
          const ist = new Date(d.getTime() + 5.5 * 3600e3);
          return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 18, 0) - 5.5 * 3600e3);
        })();
    push(ordered, `${po.id} create`, (s) =>
      createPurchase(
        s,
        { supplierId: po.supplier, godownId: po.godown, lines, orderDate: ordered.toISOString(), expectedDate: expected.toISOString(), note: po.note, createdBy: "Priya Nair" },
        ordered,
        { id: po.id },
      ),
    );
    if (po.received) {
      const rec = at(po.received);
      push(rec, `${po.id} receive`, (s) => receivePurchase(s, po.id, rec));
      for (const l of lines) effects.push({ itemId: l.itemId, godownId: po.godown, qty: l.qty, at: rec.getTime() });
    }
    if (po.cancelled) {
      const c = at(po.cancelled);
      push(c, `${po.id} cancel`, (s) => cancelPurchase(s, po.id, c));
    }
  }

  for (const so of sales) {
    const lines = so.lines.map(([key, qty, price]) => ({ itemId: iid(key), qty, unitPrice: price ?? spec(key).sell }));
    const when = new Date(toISO(so.at));
    const invoiceNow = so.status === "invoiced" || so.status === "paid" || so.status === "cancelled-invoice";
    push(when, `${so.id} create`, (s) =>
      createSale(s, { customerId: so.customer, godownId: so.godown, lines, orderDate: when.toISOString(), customerRef: so.customerRef, notes: so.notes }, when, {
        id: so.id,
        invoice: invoiceNow,
      }),
    );
    if (invoiceNow) for (const l of lines) effects.push({ itemId: l.itemId, godownId: so.godown, qty: -l.qty, at: when.getTime() });
    if (so.status === "paid") {
      const p = new Date(toISO(so.paid!));
      push(p, `${so.id} paid`, (s) => markPaid(s, so.id, p));
    }
    if (so.status === "cancelled-invoice" || so.status === "cancelled-draft") {
      const c = new Date(toISO(so.cancelled!));
      push(c, `${so.id} cancel`, (s) => cancelSale(s, so.id, c));
      if (so.status === "cancelled-invoice") for (const l of lines) effects.push({ itemId: l.itemId, godownId: so.godown, qty: l.qty, at: c.getTime() });
    }
  }

  for (const tr of transfers) {
    const when = new Date(toISO(tr.at));
    const itemId = iid(tr.key);
    push(when, tr.id, (s) => transferStock(s, { itemId, fromGodownId: tr.from, toGodownId: tr.to, qty: tr.qty, note: tr.note }, when, { id: tr.id }));
    effects.push({ itemId, godownId: tr.from, qty: -tr.qty, at: when.getTime() }, { itemId, godownId: tr.to, qty: tr.qty, at: when.getTime() });
  }

  for (const adj of ADJUSTMENTS) {
    const when = at(adj.at);
    const itemId = iid(adj.key);
    push(when, `ADJ ${adj.key}`, (s) => adjustStock(s, { itemId, godownId: adj.godown, qty: adj.qty, reason: adj.reason, note: adj.note }, when));
    effects.push({ itemId, godownId: adj.godown, qty: adj.qty, at: when.getTime() });
  }

  // OPENING (1 Aug) = target stock − net of every later movement
  const net = new Map<string, number>();
  for (const e of effects) net.set(`${e.itemId}|${e.godownId}`, (net.get(`${e.itemId}|${e.godownId}`) ?? 0) + e.qty);
  verifyRunningBalances(effects, net);

  let s = emptyState();
  ITEMS.forEach((it, i) => {
    const itemId = `i${i + 1}`;
    GODOWNS.forEach((g, gi) => {
      const opening = it.stock[gi]! - (net.get(`${itemId}|${g.id}`) ?? 0);
      if (opening < 0) throw new Error(`Seed: negative opening for ${it.sku} in ${g.code}`);
      if (opening === 0) return;
      s = must(
        applyMovement(s, { itemId, godownId: g.id, qty: opening, type: "OPENING", ref: { type: "OPENING", id: "OPENING" }, at: OPENING_AT.toISOString(), note: "Opening balance" }),
        `opening ${it.sku}`,
      );
    });
  });

  actions.sort((a, b) => a.at.getTime() - b.at.getTime() || a.order - b.order);
  for (const a of actions) s = must(a.run(s), a.label);

  return { ...s, counters: { ...s.counters, po: 2044, so: 1088, tr: 312 } };
}

let cachedSeed: InventoryState | null = null;

/** The seed is deterministic; build once and hand out the same (immutable) object. */
export function seed(): InventoryState {
  if (!cachedSeed) cachedSeed = buildSeed();
  return cachedSeed;
}

export const SEED_META = {
  owner: "Rakesh Kulkarni",
  ops: "Priya Nair",
  mainGodownId: "bhw",
};

/** Exposed for the seed-tuning script and tests. */
export const __plan = { ITEMS, PURCHASES, FIXED_SALES, calibrate, planAging };
