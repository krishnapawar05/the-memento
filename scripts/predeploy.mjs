import { spawnSync } from "node:child_process";

const isCloud = Boolean(process.env.RENDER);
if (process.argv.includes("--if-cloud") && !isCloud) {
  process.exit(0);
}

const mode = process.env.NODE_ENV ?? "development";
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const maxAttempts = isCloud ? 3 : 1;

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function run(command, args, { allowRetry = false } = {}) {
  for (let attempt = 1; attempt <= (allowRetry ? maxAttempts : 1); attempt += 1) {
    const result = spawnSync(command, args, {
      stdio: "inherit",
      shell: process.platform === "win32",
    });
    if (result.status === 0) {
      return;
    }
    if (allowRetry && attempt < maxAttempts) {
      console.warn(
        `[predeploy] Command failed (attempt ${attempt}/${maxAttempts}); retrying in 3s...`,
      );
      sleep(3000);
      continue;
    }
    process.exit(result.status ?? 1);
  }
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required before running pre-deploy.");
}

if (mode === "preview") {
  console.info("[predeploy] Running storefront preview checks...");
  run(process.execPath, ["scripts/check-preview.mjs"]);
}

console.info("[predeploy] Applying Prisma migrations (%s)...", mode);
run(npmCmd, ["run", "db:migrate", "-w", "@memento/api"], { allowRetry: true });

if (mode === "preview") {
  console.info("[predeploy] Seeding preview storefront fixtures...");
  run(npmCmd, ["run", "db:seed", "-w", "@memento/api"]);
  run(npmCmd, ["run", "db:seed-catalogue", "-w", "@memento/api"]);
} else if (mode === "production") {
  console.info("[predeploy] Production mode: skipping fixture seeding.");
} else if (process.env.MEMENTO_SHOW_FIXTURES === "true") {
  console.info("[predeploy] Non-production environment with MEMENTO_SHOW_FIXTURES=true: seeding fixtures...");
  run(npmCmd, ["run", "db:seed", "-w", "@memento/api"]);
  run(npmCmd, ["run", "db:seed-catalogue", "-w", "@memento/api"]);
}

console.info("[predeploy] Pre-deploy completed.");
