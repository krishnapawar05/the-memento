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
import { db } from "./db.js";
import { handleApiError } from "./http/errors.js";

const app = express();
const webDirectory = fileURLToPath(new URL("../../web/dist/", import.meta.url));
const webEntry = fileURLToPath(new URL("../../web/dist/index.html", import.meta.url));

app.disable("x-powered-by");
if (process.env.TRUST_PROXY !== undefined) {
  const parsed = Number(process.env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(parsed) && parsed >= 0 ? parsed : process.env.TRUST_PROXY === "true" ? 1 : false);
} else if (process.env.RAILWAY_ENVIRONMENT_ID || process.env.NODE_ENV === "production" || process.env.NODE_ENV === "preview") {
  app.set("trust proxy", 1);
}
app.use(helmet({
  strictTransportSecurity: process.env.NODE_ENV === "production" ? undefined : false,
  contentSecurityPolicy: {
    directives: {
      scriptSrc: ["'self'"],
      fontSrc: ["'self'"],
      imgSrc: ["'self'"],
      mediaSrc: ["'self'"],
      objectSrc: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === "production" ? [] : null,
    },
  },
}));
app.get("/api/v1/health/live", (_request, response) => {
  response.json({ status: "ok" });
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
app.use("/api/v1/super-admin", express.json({ limit: "16kb" }), superAdminRouter, superAdminGovernanceRouter);
app.use("/api/v1", photographyPublic, cataloguePublic);
app.use("/api", handleApiError);
app.use("/api", (_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "API route not found." } });
});

if (existsSync(webEntry)) {
  app.use(express.static(webDirectory, { index: false }));
  app.get("/{*path}", (request, response, next) => {
    if (!request.accepts("html") || /\.[^/]+$/.test(request.path)) {
      next();
      return;
    }
    response.set("X-Robots-Tag", "noindex").sendFile(webEntry);
  });
}

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? (process.env.RAILWAY_ENVIRONMENT_ID ? "0.0.0.0" : "127.0.0.1");
const server = app.listen(port, host, () => console.info("THE MEMENTO API listening on %s:%d", host, port));

let shuttingDown = false;
function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) return;
  shuttingDown = true;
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
