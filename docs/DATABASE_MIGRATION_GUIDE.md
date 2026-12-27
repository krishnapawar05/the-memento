# THE MEMENTO — Database Migration Guide

**ORM:** Prisma `^6.19.0`  
**Schema:** `apps/api/prisma/schema.prisma`  
**Migrations:** `apps/api/prisma/migrations/` (**12 versioned SQL migrations**)

## 1. Safe Local Development Workflow
```powershell
# 1. Start local PostgreSQL (auto-starts managed cluster on 127.0.0.1:55483)
npm run db:start

# 2. Validate schema and inspect migration state
npm exec -w @memento/api -- prisma validate
npm exec -w @memento/api -- prisma migrate status

# 3. Apply pending migrations safely (never resets data)
npm run db:migrate

# 4. Regenerate Prisma Client (stop dev server first on Windows if DLL locked)
npm run db:generate

# 5. Seed development fixtures (idempotent; never overwrites production)
npm run db:seed
npm run db:seed-catalogue
```

## 2. Creating New Migrations
1. Update `apps/api/prisma/schema.prisma` without altering previously applied migration SQL files (Prisma tracks SHA-256 checksums).
2. Prefer additive changes (`ADD COLUMN ... NULL`, `CREATE TABLE`, `CREATE INDEX`). For PostgreSQL `CHECK` constraints or triggers Prisma cannot express directly, append the SQL to the newly generated migration file before committing.
3. Run `npm exec -w @memento/api -- prisma validate` and test applying all migrations from scratch inside an isolated schema (as done by `npm run test:phase04`, `05`, `06`, `07`, `09`, `10`, `11`, `13`).
4. Review every `migration.sql` carefully for destructive `DROP TABLE` / `DROP COLUMN` statements before merging.

## 3. Staging & Production Deployment (Railway)
- On Railway, root `npm start` executes `node scripts/railway-predeploy.mjs --if-railway`, which runs `prisma migrate deploy` automatically before starting the API server.
- Never run `prisma migrate reset` or `prisma db push --force-reset` against staging or production databases.
- Always confirm backup/snapshot readiness before deploying destructive or data-transforming migrations.
