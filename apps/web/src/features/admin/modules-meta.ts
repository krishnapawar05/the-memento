export type AdminModuleKey =
  | "overview"
  | "products"
  | "categories"
  | "orders"
  | "services"
  | "bookings"
  | "galleries"
  | "customers"
  | "feedback"
  | "offers"
  | "coins"
  | "videos"
  | "games"
  | "studio"
  | "content"
  | "banners"
  | "testimonials"
  | "faqs"
  | "enquiries"
  | "payments"
  | "refunds"
  | "analytics"
  | "settings"
  | "notifications";

export type AdminModuleMeta = {
  key: AdminModuleKey;
  label: string;
  group: string;
  description: string;
};

export const ADMIN_MODULES: readonly AdminModuleMeta[] = [
  { key: "overview", label: "Dashboard overview", group: "Overview", description: "Live database metrics across commerce, photography, rewards and support." },
  { key: "products", label: "Products", group: "Commerce", description: "Manage catalogue items, variants, pricing, status and archival." },
  { key: "categories", label: "Categories", group: "Commerce", description: "Manage storefront product categories and publishing state." },
  { key: "orders", label: "Orders", group: "Commerce", description: "Track orders, update fulfilment status and cancel safely." },
  { key: "payments", label: "Payments", group: "Commerce", description: "Review captured payments and reconciliation status." },
  { key: "refunds", label: "Refunds", group: "Commerce", description: "Issue idempotent partial or full refunds with audit reasons." },
  { key: "services", label: "Photography services", group: "Photography", description: "Manage photography service listings and publishing state." },
  { key: "bookings", label: "Bookings", group: "Photography", description: "Approve, reject, cancel and manage photography sessions." },
  { key: "galleries", label: "Galleries", group: "Photography", description: "Manage albums and grant/revoke private customer access." },
  { key: "customers", label: "Customers", group: "Customers & Support", description: "Search customers and activate or deactivate accounts safely." },
  { key: "feedback", label: "Feedback & reviews", group: "Customers & Support", description: "Approve, reject, hide and respond to customer feedback and reviews." },
  { key: "testimonials", label: "Testimonials", group: "Customers & Support", description: "Curate approved client testimonials displayed on the storefront." },
  { key: "enquiries", label: "Contact enquiries", group: "Customers & Support", description: "Review incoming customer enquiries and update handling status." },
  { key: "offers", label: "Coupons & offers", group: "Growth & Rewards", description: "Create, schedule, activate and deactivate promotional campaigns." },
  { key: "coins", label: "Reward coins", group: "Growth & Rewards", description: "Adjust customer wallets with reasons and manage coin economics." },
  { key: "videos", label: "Watch & Earn", group: "Growth & Rewards", description: "Create and toggle Watch & Earn studio video campaigns." },
  { key: "games", label: "Games", group: "Growth & Rewards", description: "Enable or disable Play & Earn games and daily caps." },
  { key: "studio", label: "AI Product Studio", group: "Growth & Rewards", description: "Configure AI studio operations, styles, quotas and safety." },
  { key: "content", label: "Homepage content", group: "Content & Settings", description: "Edit published storefront headings, copy and calls to action." },
  { key: "banners", label: "Banners", group: "Content & Settings", description: "Publish and schedule announcement, hero and offer banners." },
  { key: "faqs", label: "FAQs", group: "Content & Settings", description: "Create, edit, publish and archive customer help entries." },
  { key: "analytics", label: "Reports & analytics", group: "Content & Settings", description: "Real PostgreSQL summaries for orders, bookings, products and coins." },
  { key: "settings", label: "Website settings", group: "Content & Settings", description: "Update brand details, contact details, hours and announcements." },
  { key: "notifications", label: "Notifications", group: "Content & Settings", description: "Create and archive operational and customer notifications." },
];

export const ADMIN_GROUPS = [
  "Overview",
  "Commerce",
  "Photography",
  "Customers & Support",
  "Growth & Rewards",
  "Content & Settings",
] as const;

export function findModule(raw?: string): AdminModuleMeta {
  return ADMIN_MODULES.find((m) => m.key === raw) ?? ADMIN_MODULES[0]!;
}
