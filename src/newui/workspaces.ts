import {
  Activity,
  BarChart3,
  Bell,
  Box,
  BookOpen,
  Camera,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  Grid3x3,
  History,
  Home,
  KeyRound,
  Layers,
  LayoutGrid,
  Link2,
  MessageCircle,
  MessageSquare,
  Package,
  ReceiptIndianRupee,
  Rocket,
  ScrollText,
  SearchCheck,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Database,
  TicketPercent,
  TrendingUp,
  UserCog,
  UserPlus,
  Users,
  WalletCards,
  Wand2,
  Warehouse,
  Wrench,
  FileSearch,
  type LucideIcon,
} from "lucide-react";

/*
 * Workspaces of the new UI (prototype "Aquakart CRM prototype 1").
 * Each sub-tab hosts an existing classic tab; `legacy` lists the classic
 * `/dashboard?tab=…&view=…` addresses it replaces, so old links and the
 * "Classic UI" switch map both ways (see legacyRoutes.ts).
 */

/** Permission gates the classic Dashboard already applies. */
export type WorkspaceGate = "settings" | "jobs" | "preinvoices" | "social";

export interface LegacyAddress {
  tab: string;
  /** Products tab `?view=` */
  view?: string;
  /** Classic in-tab view (held in state there, not in the URL). */
  sub?: string;
}

export interface Subtab {
  id: string;
  label: string;
  icon: LucideIcon;
  gate?: WorkspaceGate;
  legacy: LegacyAddress[];
  /** Extra words the command palette matches. */
  keywords?: string;
}

export interface Workspace {
  id: string;
  label: string;
  icon: LucideIcon;
  inDock: boolean;
  description: string;
  subtabs: Subtab[];
}

export const WORKSPACES: Workspace[] = [
  {
    id: "home",
    label: "Home",
    icon: Home,
    inDock: true,
    description: "Business overview and reports",
    subtabs: [
      {
        id: "overview",
        label: "Overview",
        icon: LayoutGrid,
        legacy: [{ tab: "dashboard" }],
      },
      {
        id: "analytics",
        label: "Live analytics",
        icon: Activity,
        legacy: [{ tab: "analytics" }],
      },
      {
        id: "sales-report",
        label: "Sales report",
        icon: BarChart3,
        legacy: [{ tab: "reports", sub: "sales" }],
        keywords: "reports pipeline",
      },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    icon: TrendingUp,
    inDock: true,
    description: "Leads, deals, activities and ecommerce orders",
    subtabs: [
      {
        id: "leads",
        label: "Leads",
        icon: UserPlus,
        legacy: [{ tab: "leads" }],
      },
      {
        id: "deals",
        label: "Deals",
        icon: TrendingUp,
        legacy: [{ tab: "deals" }],
      },
      {
        id: "activities",
        label: "Activities",
        icon: CheckSquare,
        legacy: [{ tab: "activities" }],
      },
      {
        id: "orders",
        label: "Orders",
        icon: ShoppingCart,
        legacy: [{ tab: "orders" }],
      },
    ],
  },
  {
    id: "billing",
    label: "Billing",
    icon: ReceiptIndianRupee,
    inDock: true,
    description: "Invoices, quotations, pre-invoices and GST",
    subtabs: [
      {
        id: "invoices",
        label: "Invoices",
        icon: FileText,
        legacy: [{ tab: "invoices" }],
      },
      {
        id: "quotations",
        label: "Quotations",
        icon: ClipboardList,
        legacy: [{ tab: "quotations" }],
      },
      {
        id: "pre-invoices",
        label: "Pre-invoices",
        icon: WalletCards,
        gate: "preinvoices",
        legacy: [{ tab: "pre-invoices" }],
      },
      {
        id: "gst",
        label: "GST filing",
        icon: FileSpreadsheet,
        legacy: [{ tab: "reports", sub: "gst" }],
        keywords: "gstr-1 gstr-3b returns tax",
      },
    ],
  },
  {
    id: "customers",
    label: "Customers",
    icon: Users,
    inDock: true,
    description: "Customers, WhatsApp, broadcasts and service",
    subtabs: [
      {
        id: "customers",
        label: "Customers",
        icon: Users,
        legacy: [{ tab: "customers" }],
      },
      {
        id: "whatsapp",
        label: "WhatsApp",
        icon: MessageCircle,
        legacy: [{ tab: "whatsapp" }],
      },
      {
        id: "broadcasts",
        label: "Broadcasts",
        icon: Bell,
        legacy: [{ tab: "notifications" }],
        keywords: "notifications",
      },
      {
        id: "service-reminders",
        label: "Service reminders",
        icon: Wrench,
        legacy: [{ tab: "service-reminders" }],
      },
    ],
  },
  {
    id: "social",
    label: "Social",
    icon: Camera,
    inDock: true,
    description: "Instagram posts, approvals, image studio and campaigns",
    subtabs: [
      {
        id: "posts",
        label: "Posts",
        icon: Camera,
        gate: "social",
        legacy: [{ tab: "social-posts" }],
        keywords: "instagram reels approvals",
      },
      {
        id: "history",
        label: "Publishing history",
        icon: History,
        gate: "social",
        legacy: [],
        keywords: "published instagram threads youtube claude mcp counts log",
      },
      {
        id: "studio",
        label: "Image studio",
        icon: Wand2,
        gate: "settings",
        legacy: [{ tab: "content-automation", sub: "studio" }],
      },
      {
        id: "settings",
        label: "Settings",
        icon: Settings2,
        gate: "settings",
        legacy: [],
        keywords: "social media instagram settings",
      },
    ],
  },
  {
    id: "content",
    label: "Content",
    icon: BookOpen,
    inDock: true,
    description:
      "Blogs, blog automation, the content calendar and the AI assistant",
    subtabs: [
      {
        id: "blogs",
        label: "Blogs",
        icon: BookOpen,
        legacy: [{ tab: "blogs" }, { tab: "products", view: "blogs" }],
      },
      {
        id: "slots",
        label: "Blog automation",
        icon: LayoutGrid,
        gate: "settings",
        legacy: [{ tab: "content-automation" }],
        keywords: "slot board drafts watchdog",
      },
      {
        id: "calendar",
        label: "Calendar",
        icon: CalendarDays,
        gate: "settings",
        legacy: [{ tab: "content-automation", sub: "calendar" }],
        keywords:
          "content calendar schedule budget forecast festivals agenda week month",
      },
      {
        id: "automation-settings",
        label: "Automation settings",
        icon: SlidersHorizontal,
        gate: "settings",
        legacy: [{ tab: "content-automation", sub: "settings" }],
      },
      {
        id: "assistant",
        label: "Assistant",
        icon: MessageSquare,
        legacy: [{ tab: "ai", sub: "chat" }],
        keywords: "ai chat",
      },
    ],
  },
  {
    id: "seo",
    label: "SEO",
    icon: SearchCheck,
    inDock: true,
    description:
      "SEO control, page SEO, keywords, autopilot, interlinking and site data",
    subtabs: [
      {
        id: "seo",
        label: "SEO control",
        icon: SearchCheck,
        legacy: [{ tab: "seo" }],
        keywords: "indexing",
      },
      {
        id: "page-seo",
        label: "Page SEO",
        icon: FileSearch,
        legacy: [{ tab: "commerce-admin", sub: "seo" }],
      },
      {
        id: "keywords",
        label: "Keywords",
        icon: SearchCheck,
        legacy: [{ tab: "ai", sub: "seo" }, { tab: "ai" }],
      },
      {
        id: "autopilot",
        label: "Autopilot",
        icon: Rocket,
        legacy: [{ tab: "ai", sub: "autopilot" }],
      },
      {
        id: "interlinking",
        label: "Interlinking",
        icon: Link2,
        legacy: [{ tab: "ai", sub: "links" }],
      },
      {
        id: "site-data",
        label: "Site data",
        icon: Database,
        legacy: [{ tab: "ai", sub: "data" }],
      },
    ],
  },
  {
    id: "catalog",
    label: "Catalog",
    icon: Package,
    inDock: true,
    description: "Products, categories and CRM stock",
    subtabs: [
      {
        id: "products",
        label: "Products",
        icon: Package,
        legacy: [{ tab: "products", view: "products" }, { tab: "products" }],
      },
      {
        id: "categories",
        label: "Categories",
        icon: Layers,
        legacy: [{ tab: "products", view: "categories" }],
      },
      {
        id: "subcategories",
        label: "Subcategories",
        icon: Grid3x3,
        legacy: [{ tab: "products", view: "subcategories" }],
      },
      {
        id: "stock",
        label: "Stock",
        icon: Warehouse,
        legacy: [{ tab: "stocks" }],
        keywords: "inventory",
      },
      {
        id: "ar-models",
        label: "AR & 3D Models",
        icon: Box,
        legacy: [],
        keywords: "augmented reality 3d glb usdz view in your space",
      },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    icon: ShieldCheck,
    inDock: false,
    description: "Commerce administration, staff, jobs and environment",
    subtabs: [
      {
        id: "overview",
        label: "Overview",
        icon: LayoutGrid,
        legacy: [],
        keywords: "administration settings index",
      },
      {
        id: "coupons",
        label: "Coupons",
        icon: TicketPercent,
        legacy: [
          { tab: "commerce-admin" },
          { tab: "commerce-admin", sub: "coupons" },
        ],
      },
      {
        id: "payments",
        label: "Payments",
        icon: WalletCards,
        legacy: [{ tab: "commerce-admin", sub: "payments" }],
        keywords: "reconcile gateways",
      },
      {
        id: "referrals",
        label: "Referrals",
        icon: Users,
        legacy: [{ tab: "commerce-admin", sub: "referrals" }],
      },
      {
        id: "staff",
        label: "Staff",
        icon: UserCog,
        legacy: [{ tab: "commerce-admin", sub: "staff" }],
      },
      {
        id: "roles",
        label: "Roles",
        icon: ShieldCheck,
        legacy: [{ tab: "commerce-admin", sub: "roles" }],
      },
      {
        id: "audit",
        label: "Audit logs",
        icon: ScrollText,
        legacy: [{ tab: "commerce-admin", sub: "audit" }],
      },
      {
        id: "jobs",
        label: "Scheduled jobs",
        icon: CalendarClock,
        gate: "jobs",
        legacy: [{ tab: "jobs" }],
      },
      {
        id: "environment",
        label: "Environment",
        icon: KeyRound,
        gate: "settings",
        legacy: [{ tab: "settings" }],
        keywords: "env keys secrets",
      },
    ],
  },
];

/** Short descriptions for the Admin overview cards. */
export const ADMIN_DESCRIPTIONS: Record<string, string> = {
  coupons: "Discount codes, limits and redemptions",
  payments: "Gateway payments and reconciliation",
  referrals: "Referral campaigns and rewards",
  staff: "Staff accounts and their roles",
  roles: "Roles and the permissions each grants",
  audit: "Who changed what, and when",
  jobs: "Scheduled and on-demand background jobs",
  environment: "Environment variables and provider keys",
};

export const DEFAULT_PATH = "/app/home/overview";

export const findWorkspace = (id: string | undefined) =>
  WORKSPACES.find((workspace) => workspace.id === id);

export const findSubtab = (
  workspace: Workspace | undefined,
  id: string | undefined,
) => workspace?.subtabs.find((subtab) => subtab.id === id);

export const appPath = (workspaceId: string, subtabId: string) =>
  `/app/${workspaceId}/${subtabId}`;
