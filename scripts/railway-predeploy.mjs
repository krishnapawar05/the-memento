import { spawnSync } from "node:child_process";

if (process.argv.includes("--if-railway") && !process.env.RAILWAY_ENVIRONMENT_ID) {
  process.exit(0);
}

const mode = process.env.NODE_ENV ?? "development";
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required before running Railway pre-deploy.");
}

if (mode === "preview") {
  console.info("[railway-predeploy] Running storefront preview checks...");
  run(process.execPath, ["scripts/check-preview.mjs"]);
}

console.info("[railway-predeploy] Applying Prisma migrations (%s)...", mode);
run(npmCmd, ["run", "db:migrate", "-w", "@memento/api"]);

if (mode === "preview") {
  console.info("[railway-predeploy] Seeding preview storefront fixtures...");
  run(npmCmd, ["run", "db:seed", "-w", "@memento/api"]);
  run(npmCmd, ["run", "db:seed-catalogue", "-w", "@memento/api"]);
} else if (mode === "production") {
  console.info("[railway-predeploy] Production mode: skipping fixture seeding.");
} else if (process.env.MEMENTO_SHOW_FIXTURES === "true") {
  console.info("[railway-predeploy] Non-production environment with MEMENTO_SHOW_FIXTURES=true: seeding fixtures...");
  run(npmCmd, ["run", "db:seed", "-w", "@memento/api"]);
  run(npmCmd, ["run", "db:seed-catalogue", "-w", "@memento/api"]);
}

console.info("[railway-predeploy] Pre-deploy completed.");
