# THE MEMENTO — Database Backup & Recovery Guide

**Provider:** Managed PostgreSQL (Railway Postgres in staging/production; local cluster on `127.0.0.1:55483` for development)

## 1. Backup Strategy
- **Production / Staging (Railway):** Enable Railway scheduled PostgreSQL volume backups/snapshots (daily recommended; retain at least 7 daily + 4 weekly recovery points).
- **Pre-migration snapshots:** Take a manual logical backup (`pg_dump`) before any major schema migration or bulk data backfill.
- **Repository hygiene:** Never commit `.sql` dumps, CSV exports, customer PII, or connection strings to Git.

## 2. Logical Backup (`pg_dump`)
Run from a secure operator terminal with `DATABASE_URL` loaded in memory (never echoed into logs):
```powershell
pg_dump "$env:DATABASE_URL" --format=custom --no-owner --no-privileges --file="memento_backup_$(Get-Date -Format 'yyyyMMdd_HHmmss').dump"
```

## 3. Restore Verification (`pg_restore`)
Always test restores into a **separate empty scratch database**, never overwriting production directly:
```powershell
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$env:SCRATCH_DATABASE_URL" "memento_backup_YYYYMMDD_HHMMSS.dump"
```
Verify row counts across critical tables (`User`, `Order`, `Payment`, `Booking`, `CoinWallet`, `CoinTransaction`, `AdminActivityLog`, `AuditLog`) and run `prisma migrate status`.

## 4. Migration Failure Recovery
- `prisma migrate deploy` wraps each migration SQL file in a transaction on PostgreSQL so failed DDL rolls back cleanly.
- Check status via `npm exec -w @memento/api -- prisma migrate status`.
- Resolve failed migration state only after inspecting `_prisma_migrations` and verifying database integrity; never mark failed partial DDL as applied without reviewing the database state.
- For append-only business mistakes, record **compensating operations** (refunds, reversing coin transactions, audited reversals) rather than rewriting historical rows.
