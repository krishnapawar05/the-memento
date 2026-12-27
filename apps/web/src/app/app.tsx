import { SiteSettingsProvider } from "./site-settings";
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Header } from "./header";
import { Footer } from "./footer";
import { LoadingState } from "@/components/shared/feedback";
import { ErrorBoundary } from "@/components/shared/error-boundary";
import { HomePage } from "@/features/home/home-page";
import { homeFixtures } from "@/features/home/content";
import { AuthProvider } from "@/features/auth/auth-context";
import { initGa4, trackPageView } from "@/lib/analytics";
import { pendingTitle } from "./navigation";

const Services = lazy(() => import("@/features/photography/services").then((module) => ({ default: module.ServicesPage })));
const Service = lazy(() => import("@/features/photography/services").then((module) => ({ default: module.ServicePage })));
const Booking = lazy(() => import("@/features/photography/booking-page").then((module) => ({ default: module.BookingFlowPage })));
const MyBookings = lazy(() => import("@/features/photography/my-bookings-pages").then((module) => ({ default: module.MyBookingsListPage })));
const BookingDetail = lazy(() => import("@/features/photography/my-bookings-pages").then((module) => ({ default: module.BookingDetailPage })));
const Portfolio = lazy(() => import("@/features/photography/portfolio").then((module) => ({ default: module.PortfolioPage })));
const Project = lazy(() => import("@/features/photography/portfolio").then((module) => ({ default: module.ProjectPage })));
const Gallery = lazy(() => import("@/features/photography/gallery").then((module) => ({ default: module.GalleryPage })));
const About = lazy(() => import("@/features/photography/about").then((module) => ({ default: module.AboutPage })));

const Login = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.LoginPage })));
const Register = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.RegisterPage })));
const ForgotPassword = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPassword = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmail = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.VerifyEmailPage })));
const AdminLogin = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.AdminLoginPage })));
const SuperAdminLogin = lazy(() => import("@/features/auth/auth-pages").then((m) => ({ default: m.SuperAdminLoginPage })));

const AccountOverview = lazy(() => import("@/features/account/account-pages").then((m) => ({ default: m.AccountOverviewPage })));
const AccountProfile = lazy(() => import("@/features/account/account-pages").then((m) => ({ default: m.AccountProfilePage })));
const AccountAddresses = lazy(() => import("@/features/account/account-pages").then((m) => ({ default: m.AccountAddressesPage })));
const AccountSettings = lazy(() => import("@/features/account/account-pages").then((m) => ({ default: m.AccountSettingsPage })));
const AdminDashboard = lazy(() => import("@/features/admin/admin-shell").then((m) => ({ default: m.AdminDashboardPage })));
const SuperAdminDashboard = lazy(() => import("@/features/super-admin/super-admin-page").then((m) => ({ default: m.SuperAdminDashboardPage })));
const Shop = lazy(() => import("@/features/shop/shop-page").then((m) => ({ default: m.ShopPage })));
const Compare = lazy(() => import("@/features/shop/compare-page").then((m) => ({ default: m.ComparePage })));
const ProductDetail = lazy(() => import("@/features/shop/product-detail-page").then((m) => ({ default: m.ProductDetailPage })));
const Customise = lazy(() => import("@/features/shop/customise-page").then((m) => ({ default: m.CustomisePage })));
const Wishlist = lazy(() => import("@/features/shop/wishlist-page").then((m) => ({ default: m.WishlistPage })));
const Cart = lazy(() => import("@/features/commerce/cart-page").then((m) => ({ default: m.CartPage })));
const Checkout = lazy(() => import("@/features/commerce/checkout-page").then((m) => ({ default: m.CheckoutPage })));
const PaymentStatus = lazy(() => import("@/features/commerce/payment-status-page").then((m) => ({ default: m.PaymentStatusPage })));
const OrdersList = lazy(() => import("@/features/commerce/orders-pages").then((m) => ({ default: m.OrdersListPage })));
const OrderDetail = lazy(() => import("@/features/commerce/orders-pages").then((m) => ({ default: m.OrderDetailPage })));
const Studio = lazy(() => import("@/features/studio/studio-page").then((m) => ({ default: m.StudioPage })));
const MyGalleryList = lazy(() => import("@/features/community/my-gallery-pages").then((m) => ({ default: m.MyGalleryListPage })));
const MyGalleryAlbum = lazy(() => import("@/features/community/my-gallery-pages").then((m) => ({ default: m.MyGalleryAlbumPage })));
const SharedGallery = lazy(() => import("@/features/community/my-gallery-pages").then((m) => ({ default: m.SharedGalleryPage })));
const Feedback = lazy(() => import("@/features/community/feedback-page").then((m) => ({ default: m.FeedbackPage })));
const Contact = lazy(() => import("@/features/community/support-pages").then((m) => ({ default: m.ContactPage })));
const Faq = lazy(() => import("@/features/community/support-pages").then((m) => ({ default: m.FaqPage })));
const SupportTickets = lazy(() => import("@/features/community/support-pages").then((m) => ({ default: m.SupportTicketsPage })));
const SupportTicketDetail = lazy(() => import("@/features/community/support-pages").then((m) => ({ default: m.SupportTicketDetailPage })));
const Policy = lazy(() => import("@/features/community/policy-page").then((m) => ({ default: m.PolicyPage })));
const RewardsOverview = lazy(() => import("@/features/rewards/rewards-overview-page").then((m) => ({ default: m.RewardsOverviewPage })));
const MyCoins = lazy(() => import("@/features/rewards/my-coins-page").then((m) => ({ default: m.MyCoinsPage })));
const WatchEarn = lazy(() => import("@/features/rewards/watch-earn-page").then((m) => ({ default: m.WatchEarnPage })));
const Games = lazy(() => import("@/features/rewards/games-page").then((m) => ({ default: m.GamesPage })));
const Offers = lazy(() => import("@/features/marketing/offers-page").then((m) => ({ default: m.OffersPage })));
const ReferralsLoyalty = lazy(() => import("@/features/marketing/referrals-loyalty-page").then((m) => ({ default: m.ReferralsLoyaltyPage })));

const RouteMessage = lazy(() => import("./route-message"));

function LiveHomePage() {
  const [offers,setOffers] = useState(homeFixtures.offers);
  const [testimonials, setTestimonials] = useState(homeFixtures.testimonials);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/offers", { signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then((data: { items: {title:string;description:string;live:boolean;usageRemaining:number|null;fixture:boolean}[] } | null) => {
        if (!controller.signal.aborted && data) setOffers(data.items
          .filter(o => o.live && o.usageRemaining !== 0 && !o.fixture)
          .slice(0,1).map(o => ({ title:o.title, description:o.description, href:"/offers" })));
      }).catch(() => {});
    fetch("/api/v1/testimonials", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { items?: Array<{ quote: string; attribution: string }> } | null) => {
        if (!controller.signal.aborted && payload?.items) {
          setTestimonials(payload.items);
        }
      })
      .catch(() => {});

    return () => controller.abort();
  }, []);

  return <HomePage content={{ ...homeFixtures, offers, testimonials }} />;
}

function PageLifecycle() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    initGa4();
    const title = pendingTitle(pathname);
    document.title = pathname === "/"
      ? "THE MEMENTO | Personalised Photo Gifts, Frames & Albums"
      : (title ?? "Page unavailable") + " | THE MEMENTO";
    trackPageView(pathname);

    if (hash) {
      window.requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
      return;
    }
    window.scrollTo(0, 0);
    if (pathname !== "/") document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [pathname, hash]);

  return null;
}

export function App() {
  return (
    <AuthProvider>
      <SiteSettingsProvider>
      <BrowserRouter>
        <PageLifecycle />
        <a href="#main-content" className="skip-link">Skip to content</a>
        <Header />
        <main id="main-content" tabIndex={-1}>
          <ErrorBoundary>
          <Suspense fallback={<LoadingState label="Loading page…" />}>
            <Routes>
              <Route path="/" element={<LiveHomePage />} />
              <Route path="/photography" element={<Services />} />
              <Route path="/photography/:serviceSlug" element={<Service />} />
              <Route path="/photography/:serviceSlug/book" element={<Booking />} />
              <Route path="/portfolio" element={<Portfolio />} />
              <Route path="/portfolio/:projectSlug" element={<Project />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/gallery/:albumSlug" element={<Gallery />} />
              <Route path="/about" element={<About />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route path="/super-admin/login" element={<SuperAdminLogin />} />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/:module" element={<AdminDashboard />} />
              <Route path="/super-admin" element={<SuperAdminDashboard />} />
              <Route path="/super-admin/:section" element={<SuperAdminDashboard />} />
              <Route path="/account" element={<AccountOverview />} />
              <Route path="/account/profile" element={<AccountProfile />} />
              <Route path="/account/addresses" element={<AccountAddresses />} />
              <Route path="/account/settings" element={<AccountSettings />} />
              <Route path="/account/orders" element={<OrdersList />} />
              <Route path="/account/orders/:id" element={<OrderDetail />} />
              <Route path="/account/bookings" element={<MyBookings />} />
              <Route path="/account/bookings/:id" element={<BookingDetail />} />
              <Route path="/account/gallery" element={<MyGalleryList />} />
              <Route path="/account/gallery/:albumId" element={<MyGalleryAlbum />} />
              <Route path="/gallery/share/:token" element={<SharedGallery />} />
              <Route path="/account/coins" element={<MyCoins />} />
              <Route path="/rewards" element={<RewardsOverview />} />
              <Route path="/rewards/watch" element={<WatchEarn />} />
              <Route path="/rewards/games" element={<Games />} />
              <Route path="/offers" element={<Offers />} />
              <Route path="/account/referrals" element={<ReferralsLoyalty />} />
              <Route path="/account/wishlist" element={<Wishlist />} />
              <Route path="/account/support" element={<SupportTickets />} />
              <Route path="/account/support/:id" element={<SupportTicketDetail />} />
              <Route path="/feedback" element={<Feedback />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/faq" element={<Faq />} />
              <Route path="/policies/privacy" element={<Policy kind="privacy" />} />
              <Route path="/policies/terms" element={<Policy kind="terms" />} />
              <Route path="/policies/shipping" element={<Policy kind="shipping" />} />
              <Route path="/policies/refunds" element={<Policy kind="refunds" />} />
              <Route path="/shop" element={<Shop />} />
              <Route path="/shop/category/:categorySlug" element={<Shop />} />
              <Route path="/shop/compare" element={<Compare />} />
              <Route path="/shop/products/:productSlug" element={<ProductDetail />} />
              <Route path="/shop/products/:productSlug/customise" element={<Customise />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/payment/:reference" element={<PaymentStatus />} />
              <Route path="/studio" element={<Studio />} />
              <Route path="*" element={<RouteMessage />} />
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </main>
        <Footer />
      </BrowserRouter>
      </SiteSettingsProvider>
    </AuthProvider>
  );
}
