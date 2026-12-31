export const mainNavigation = [
  { label: "Home", to: "/" },
  { label: "Photography", to: "/photography", children: [
    { label: "Weddings & celebrations", to: "/photography/weddings" },
    { label: "Couples & family", to: "/photography/family" },
    { label: "Portraits & studio", to: "/photography/portraits" },
  ] },
  { label: "Shop", to: "/shop", children: [
    { label: "Photo frames", to: "/shop/category/photo-frames" },
    { label: "Photo albums", to: "/shop/category/photo-albums" },
    { label: "Canvas prints", to: "/shop/category/canvas-prints" },
    { label: "Personalised gifts", to: "/shop/category/personalised-gifts" },
  ] },
  { label: "AI Product Studio", to: "/studio" },
  { label: "Portfolio", to: "/portfolio", children: [
    { label: "Photography gallery", to: "/gallery" },
  ] },
  { label: "Offers", to: "/offers" },
  { label: "Rewards", to: "/rewards", children: [
    { label: "Watch & Earn", to: "/rewards/watch" },
    { label: "Games", to: "/rewards/games" },
  ] },
] as const;

export const footerGroups = [
  { title: "Studio", links: [
    { label: "Photography services", to: "/photography" },
    { label: "Weddings & celebrations", to: "/photography/weddings" },
    { label: "Couples & family", to: "/photography/family" },
    { label: "Portraits & studio", to: "/photography/portraits" },
    { label: "Portfolio", to: "/portfolio" },
    { label: "Photography gallery", to: "/gallery" },
    { label: "My Gallery", to: "/account/gallery" },
  ] },
  { title: "Products", links: [
    { label: "All products", to: "/shop" },
    { label: "Frames", to: "/shop/category/photo-frames" },
    { label: "Photo albums", to: "/shop/category/photo-albums" },
    { label: "Canvas prints", to: "/shop/category/canvas-prints" },
    { label: "Personalised gifts", to: "/shop/category/personalised-gifts" },
    { label: "AI Product Studio", to: "/studio" },
  ] },
  { title: "Customer service", links: [
    { label: "Track orders", to: "/account/orders" },
    { label: "Contact & support", to: "/contact" },
    { label: "FAQ", to: "/faq" },
    { label: "Feedback & reviews", to: "/feedback" },
    { label: "About the studio", to: "/about" },
  ] },
  { title: "Policies", links: [
    { label: "Privacy", to: "/policies/privacy" },
    { label: "Terms", to: "/policies/terms" },
    { label: "Shipping", to: "/policies/shipping" },
    { label: "Refunds", to: "/policies/refunds" },
  ] },
] as const;

const titledRoutes = new Map<string, string>([
  ...mainNavigation.flatMap((item): [string, string][] => [
    [item.to, item.label],
    ...("children" in item ? item.children.map((child): [string, string] => [child.to, child.label]) : []),
  ]),
  ...footerGroups.flatMap(({ links }) => links.map((item): [string, string] => [item.to, item.label])),
  ["/account", "My account"],
  ["/account/profile", "Profile & security"],
  ["/account/addresses", "Addresses"],
  ["/account/settings", "Account settings"],
  ["/account/orders", "My Orders"],
  ["/account/bookings", "My Bookings"],
  ["/account/gallery", "My Gallery"],
  ["/account/coins", "My Coins"],
  ["/account/referrals", "Referrals & loyalty"],
  ["/account/wishlist", "Wishlist"],
  ["/account/support", "Support tickets"],
  ["/feedback", "Feedback & Reviews"],
  ["/login", "Sign in"],
  ["/register", "Create account"],
  ["/forgot-password", "Forgot password"],
  ["/reset-password", "Reset password"],
  ["/verify-email", "Verify email"],
  ["/admin/login", "Admin sign in"],
  ["/super-admin/login", "Super Admin sign in"],
  ["/admin", "Admin portal"],
  ["/super-admin", "Super Admin portal"],
  ["/cart", "Shopping bag"],
  ["/checkout", "Checkout"],
  ["/policies/privacy", "Privacy policy"],
  ["/policies/terms", "Terms"],
  ["/shop/compare", "Compare keepsakes"],
  ["/shop/category/wall-art", "Wall art & posters"],
  ["/shop/category/occasion-keepsakes", "Occasion keepsakes"],
  ["/shop/products/portrait-frame", "The Portrait Frame"],
  ["/shop/products/heirloom-album", "The Heirloom Album"],
  ["/shop/products/gallery-canvas", "The Gallery Canvas"],
  ["/shop/products/everyday-mug", "The Everyday Mug"],
]);

export function pendingTitle(path: string) {
  const clean = path.replace(/\/$/, "") || "/";
  const exact = titledRoutes.get(clean);
  if (exact) return exact;
  if (clean.startsWith("/admin/")) return "Admin dashboard";
  if (clean.startsWith("/super-admin/")) return "Super Admin";
  if (clean.startsWith("/account/orders/")) return "Order details";
  if (clean.startsWith("/account/bookings/")) return "Booking details";
  if (clean.startsWith("/account/gallery/")) return "Private album";
  if (clean.startsWith("/account/support/")) return "Support ticket";
  if (clean.startsWith("/gallery/share/")) return "Shared gallery";
  if (clean.startsWith("/payment/")) return "Payment status";
  if (clean.startsWith("/shop/products/")) return "Product details";
  if (clean.startsWith("/shop/category/")) return "Shop collection";
  if (clean.startsWith("/photography/")) return "Photography service";
  if (clean.startsWith("/portfolio/")) return "Portfolio project";
  if (clean.startsWith("/gallery/")) return "Gallery album";
  return undefined;
}
