import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, unlinkSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envPath = path.join(rootDir, "apps", "api", ".env");
const dataDir = path.join(rootDir, "artifacts", "phase-02-postgres", "data");
const logFile = path.join(rootDir, "artifacts", "phase-02-postgres", "postgres.log");
const pidFile = path.join(dataDir, "postmaster.pid");

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const MANAGED_PORT = 55483;

function readDatabaseTarget() {
  let raw = process.env.DATABASE_URL ?? "";
  if (!raw && existsSync(envPath)) {
    const content = readFileSync(envPath, "utf8");
    const match = content.match(/^\s*DATABASE_URL\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s#]+))/m);
    raw = match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
  }
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return {
      host: parsed.hostname,
      port: Number(parsed.port || "5432"),
    };
  } catch {
    return null;
  }
}

function isPortOpen(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (ok) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code === "EPERM";
  }
}

function findPgCtl() {
  const onPath = spawnSync(process.platform === "win32" ? "where.exe" : "which", ["pg_ctl"], {
    encoding: "utf8",
  });
  if (onPath.status === 0) {
    const first = onPath.stdout.split(/\r?\n/).find((line) => line.trim());
    if (first && existsSync(first.trim())) return first.trim();
  }
  if (process.platform === "win32") {
    const pgRoot = "C:\\Program Files\\PostgreSQL";
    if (existsSync(pgRoot)) {
      const versions = readdirSync(pgRoot)
        .filter((entry) => /^\d+$/.test(entry))
        .sort((a, b) => Number(b) - Number(a));
      for (const version of versions) {
        const candidate = path.join(pgRoot, version, "bin", "pg_ctl.exe");
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function cleanStalePid() {
  if (!existsSync(pidFile)) return;
  const firstLine = readFileSync(pidFile, "utf8").split(/\r?\n/)[0]?.trim();
  const pid = Number(firstLine);
  if (!isPidAlive(pid)) {
    try {
      unlinkSync(pidFile);
    } catch {
      // Ignore race if PostgreSQL already cleared the file.
    }
  }
}

async function waitForPort(host, port, attempts = 40) {
  for (let i = 0; i < attempts; i += 1) {
    if (await isPortOpen(host, port, 500)) return true;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
}

function runPgCtl(pgCtl, action) {
  const args =
    action === "start"
      ? ["-D", dataDir, "-l", logFile, "-o", `-p ${MANAGED_PORT}`, "-w", "start"]
      : ["-D", dataDir, action];
  return spawnSync(pgCtl, args, {
    encoding: "utf8",
    stdio: action === "start" ? "ignore" : action === "status" ? "pipe" : "inherit",
    windowsHide: true,
  });
}

function startDetachedPgCtl(pgCtl) {
  return new Promise((resolve) => {
    const child = spawn(
      pgCtl,
      ["-D", dataDir, "-l", logFile, "-o", `-p ${MANAGED_PORT}`, "-w", "start"],
      {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      },
    );
    child.once("error", () => resolve(1));
    child.once("exit", (code) => resolve(code ?? 0));
  });
}

async function main() {
  const mode = process.argv[2] ?? "ensure";
  if (mode === "ensure" && process.env.RAILWAY_ENVIRONMENT_ID) {
    return;
  }
  const target = readDatabaseTarget();
  const isManagedLocal =
    Boolean(target) &&
    LOCAL_HOSTS.has(target.host) &&
    target.port === MANAGED_PORT &&
    existsSync(path.join(dataDir, "PG_VERSION"));

  if (mode === "stop") {
    if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
      console.log("Local PostgreSQL cluster not found at", dataDir);
      return;
    }
    const pgCtl = findPgCtl();
    if (!pgCtl) {
      console.error("pg_ctl not found on PATH or under C:\\Program Files\\PostgreSQL.");
      process.exit(1);
    }
    const res = runPgCtl(pgCtl, "stop");
    if (res.status !== 0) process.exit(res.status ?? 1);
    return;
  }

  if (mode === "status") {
    if (!target) {
      console.log("DATABASE_URL is not configured in apps/api/.env.");
      process.exit(1);
    }
    const open = await isPortOpen(target.host, target.port);
    console.log(`Database target ${target.host}:${target.port} is ${open ? "REACHABLE" : "UNREACHABLE"}.`);
    process.exit(open ? 0 : 1);
  }

  if (!target) {
    console.warn("[db] DATABASE_URL not found in apps/api/.env; skipping automatic local DB check.");
    return;
  }

  if (await isPortOpen(target.host, target.port)) {
    return;
  }

  if (!isManagedLocal) {
    console.error(`[db] Cannot reach PostgreSQL at ${target.host}:${target.port}. Make sure your database server is running.`);
    process.exit(1);
  }

  const pgCtl = findPgCtl();
  if (!pgCtl) {
    console.error(`[db] PostgreSQL at 127.0.0.1:${MANAGED_PORT} is stopped and pg_ctl was not found to start it automatically.`);
    process.exit(1);
  }

  cleanStalePid();
  console.log(`[db] Starting local PostgreSQL in background on 127.0.0.1:${MANAGED_PORT}...`);
  const exitCode = await startDetachedPgCtl(pgCtl);
  if (exitCode !== 0) {
    console.error(`[db] Failed to start PostgreSQL. Check ${logFile} for details.`);
    process.exit(exitCode);
  }

  const ready = await waitForPort("127.0.0.1", MANAGED_PORT);
  if (!ready) {
    console.error(`[db] PostgreSQL did not accept connections on 127.0.0.1:${MANAGED_PORT}. Check ${logFile}.`);
    process.exit(1);
  }
  console.log(`[db] Local PostgreSQL is ready on 127.0.0.1:${MANAGED_PORT}.`);
}

main().catch((error) => {
  console.error("[db] Local database check failed:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
