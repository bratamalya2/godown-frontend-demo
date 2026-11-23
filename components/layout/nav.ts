import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  Package,
  ReceiptText,
  ShoppingCart,
  Truck,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: "low";
}

export const MAIN_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/sales", label: "Sales", icon: ReceiptText },
  { href: "/purchases", label: "Purchases", icon: ShoppingCart },
  { href: "/stock", label: "Stock", icon: Package, badge: "low" },
  { href: "/reports", label: "Reports", icon: BarChart3 },
];

export const INVENTORY_NAV: NavItem[] = [
  { href: "/godowns", label: "Godowns", icon: Warehouse },
  { href: "/transfers", label: "Transfers", icon: ArrowLeftRight },
];

export const DIRECTORY_NAV: NavItem[] = [
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/suppliers", label: "Suppliers", icon: Truck },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
