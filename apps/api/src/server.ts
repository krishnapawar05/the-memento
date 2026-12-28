import "dotenv/config";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { photographyPublic } from "./modules/photography/public-router.js";
import { photographyManagement } from "./modules/photography/management-router.js";
import { authRouter } from "./modules/auth/router.js";
import { accountRouter } from "./modules/account/router.js";
import { adminOverviewRouter, superAdminRouter } from "./modules/access/governance-router.js";
import { superAdminGovernanceRouter } from "./modules/access/super-admin-router.js";
import { cataloguePublic } from "./modules/catalogue/public-router.js";
import { catalogueCustomer } from "./modules/catalogue/customer-router.js";
import { catalogueManagement } from "./modules/catalogue/management-router.js";
import { commerceRouter } from "./modules/commerce/cart-checkout-router.js";
import { webhookRouter } from "./modules/commerce/webhook-router.js";
import { commerceManagement } from "./modules/commerce/management-router.js";
import { bookingsRouter } from "./modules/bookings/router.js";
import { bookingsManagement } from "./modules/bookings/management-router.js";
import { studioRouter } from "./modules/studio/router.js";
import { studioManagement } from "./modules/studio/management-router.js";
import { privateGalleryManagement, privateGalleryRouter } from "./modules/community/private-gallery-router.js";
import { feedbackManagement, feedbackRouter } from "./modules/community/router.js";
import { supportManagement, supportRouter } from "./modules/community/support-router.js";
import { rewardsRouter } from "./modules/rewards/router.js";
import { rewardsManagement } from "./modules/rewards/management-router.js";
import { marketingRouter } from "./modules/marketing/router.js";
import { marketingManagement } from "./modules/marketing/management-router.js";
import { adminConsoleRouter, adminPublicRouter } from "./modules/admin/router.js";
import { notificationsManagementRouter, notificationsPublicRouter } from "./modules/notifications/router.js";
import { analyticsRouter } from "./modules/analytics/router.js";
import { getRuntimeEnvironment } from "./config/env.js";
import { runMaintenancePass, startMaintenanceScheduler } from "./jobs/maintenance.js";
import { ensureStagingDemoAccounts, isStagingDemoEnabled } from "./modules/auth/staging-demo.js";
import { requireCsrf, requirePermission } from "./modules/access/staff-session.js";
import { db } from "./db.js";
import { handleApiError } from "./http/errors.js";

const app = express();
const webDirectory = fileURLToPath(new URL("../../web/dist/", import.meta.url));
const webEntry = fileURLToPath(new URL("../../web/dist/index.html", import.meta.url));

app.disable("x-powered-by");
if (process.env.TRUST_PROXY !== undefined) {
  const parsed = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(parsed) && parsed >= 0 ? parsed : process.env.TRUST_PROXY === "true" ? 1 : false);
} else if (process.env.RENDER || process.env.NODE_ENV === "production" || process.env.NODE_ENV === "preview") {
  app.set("trust proxy", 1);
}
const ga4Enabled = Boolean(process.env.VITE_GA4_MEASUREMENT_ID && /^G-[A-Z0-9]+$/i.test(process.env.VITE_GA4_MEASUREMENT_ID));
app.use(helmet({
  strictTransportSecurity: process.env.NODE_ENV === "production" ? undefined : false,
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ga4Enabled ? ["'self'", "https://www.googletagmanager.com"] : ["'self'"],
      connectSrc: ga4Enabled ? ["'self'", "https://*.google-analytics.com", "https://*.analytics.google.com"] : ["'self'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'", "blob:"],
      mediaSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null,
    },
  },
}));
app.use((_request, response, next) => {
  response.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  next();
});
app.get("/api/v1/health/live", (_request, response) => {
  response.json({ status: "ok" });
});
// Lightweight PII-free API request logger (excludes query strings, bodies, headers and cookies).
app.use("/api", (request, response, next) => {
  const startedAt = Date.now();
  response.on("finish", () => {
    if (request.path === "/v1/health/live" || request.path === "/v1/health/ready") return;
    const ms = Date.now() - startedAt;
    if (process.env.NODE_ENV !== "test") {
      console.info("%s %s %d %dms", request.method, request.baseUrl + request.path, response.statusCode, ms);
    }
  });
  next();
});
app.get("/api/v1/health/ready", async (_request, response) => {
  try {
    const [product, service] = await Promise.all([
      db.product.findFirst({ where: { status: "PUBLISHED" }, select: { id: true } }),
      db.photographyService.findFirst({ where: { status: "PUBLISHED" }, select: { id: true } }),
    ]);
    if (process.env.NODE_ENV === "preview" && (!product || !service)) {
      response.status(503).json({ status: "unseeded" });
      return;
    }
    response.json({ status: "ready" });
  } catch {
    response.status(503).json({ status: "unavailable" });
  }
});
if (process.env.NODE_ENV === "preview") {
  app.use("/api", (request, response, next) => {
    if (["GET", "HEAD"].includes(request.method)) return next();
    response.status(403).json({ error: { code: "PREVIEW", message: "Changes are disabled in the storefront preview." } });
  });
}
app.use("/api/v1/webhooks", express.raw({ type: "application/json", limit: "256kb" }), webhookRouter);
app.use("/api/v1/auth", express.json({ limit: "16kb" }), authRouter);
app.use("/api/v1/me", express.json({ limit: "16kb" }), accountRouter);
app.use("/api/v1/uploads", express.json({ limit: "12mb" }));
app.use("/api/v1/customisations", express.json({ limit: "32kb" }));
app.use("/api/v1", express.json({ limit: "32kb" }), catalogueCustomer, commerceRouter, bookingsRouter, studioRouter, privateGalleryRouter, feedbackRouter, supportRouter, rewardsRouter, marketingRouter, adminPublicRouter, notificationsPublicRouter);
app.use("/api/v1/admin", express.json({ limit: "32kb" }), adminOverviewRouter, photographyManagement, catalogueManagement, commerceManagement, bookingsManagement, studioManagement, privateGalleryManagement, feedbackManagement, supportManagement, rewardsManagement, marketingManagement, adminConsoleRouter, notificationsManagementRouter, analyticsRouter);
app.post("/api/v1/admin/jobs/run-maintenance", async (request, response, next) => {
  try {
    const actor = await requirePermission(request, "settings.operational");
    requireCsrf(request, actor, process.env.NODE_ENV === "production");
    const summary = await runMaintenancePass();
    if (!summary) {
      response.status(409).json({ error: { code: "JOB_BUSY", message: "Maintenance pass is already running." } });
      return;
    }
    response.json(summary);
  } catch (error) {
    next(error);
  }
});
app.use("/api/v1/super-admin", express.json({ limit: "16kb" }), superAdminRouter, superAdminGovernanceRouter);
app.use("/api/v1", photographyPublic, cataloguePublic);
app.use("/api", handleApiError);
app.use("/api", (_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "API route not found." } });
});

if (existsSync(webEntry)) {
  app.use(express.static(webDirectory, {
    index: false,
    setHeaders: (response, filePath) => {
      const normalized = filePath.replace(/\\/g, "/");
      if (normalized.includes("/assets/")) {
        response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      } else if (normalized.includes("/images/") || normalized.endsWith("/favicon.svg")) {
        response.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
      } else if (normalized.endsWith(".html")) {
        response.setHeader("Cache-Control", "no-cache");
      } else {
        response.setHeader("Cache-Control", "public, max-age=3600");
      }
    },
  }));
  const PRIVATE_ROBOTS_PREFIXES = [
    "/account",
    "/admin",
    "/super-admin",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/cart",
    "/checkout",
    "/payment",
    "/gallery/share",
  ];
  app.get("/{*path}", (request, response, next) => {
    if (!request.accepts("html") || /\.[^/]+$/.test(request.path)) {
      next();
      return;
    }
    response.set("Cache-Control", "no-cache");
    const isPrivatePath = PRIVATE_ROBOTS_PREFIXES.some(
      (prefix) => request.path === prefix || request.path.startsWith(`${prefix}/`),
    );
    if (process.env.NODE_ENV !== "production" || isPrivatePath) {
      response.set("X-Robots-Tag", "noindex");
    }
    response.sendFile(webEntry);
  });
}

const runtimeEnv = getRuntimeEnvironment();
const port = runtimeEnv.port;
const host = runtimeEnv.host;
const server = app.listen(port, host, () =>
  console.info(
    "THE MEMENTO API listening on %s:%d (env=%s storage=%s razorpay=%s ai=%s email=%s whatsapp=%s)",
    host,
    port,
    runtimeEnv.nodeEnv,
    runtimeEnv.storageBackend,
    runtimeEnv.razorpayConfigured ? "configured" : "pending",
    runtimeEnv.aiProvider,
    runtimeEnv.emailConfigured ? "configured" : "pending",
    runtimeEnv.whatsappConfigured ? "configured" : "pending",
  ),
);

const stopMaintenanceScheduler = startMaintenanceScheduler();
if (isStagingDemoEnabled()) {
  void ensureStagingDemoAccounts().catch((error: unknown) => {
    console.error("Staging demo setup failed:", error instanceof Error ? error.message : "Unknown");
  });
}

let shuttingDown = false;
function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
  stopMaintenanceScheduler();
  console.info("Received %s, shutting down gracefully...", signal);
  const timer = setTimeout(() => {
    console.error("Forced exit after shutdown timeout.");
    process.exit(1);
  }, 10_000);
  timer.unref();
  server.close(() => {
    db.$disconnect()
      .catch((error: unknown) => {
        console.error("Error disconnecting Prisma client:", error instanceof Error ? error.name : "Unknown");
      })
      .finally(() => {
        clearTimeout(timer);
        process.exit(0);
      });
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
