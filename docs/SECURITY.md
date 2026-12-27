# Security Policy — THE MEMENTO

## Secret Handling
- Never commit `.env`, API keys, Razorpay secrets, OpenAI keys, S3 IAM credentials, WhatsApp tokens, email API keys, or database dumps.
- Rotate any credential immediately if suspected exposed, and revoke affected staff sessions via `/super-admin/admins`.

## Reporting Issues
Report confirmed vulnerabilities internally to B2World engineering leadership before public disclosure. Do not run destructive security testing against production.

## High-Priority Production Controls
- Set `NODE_ENV=production`, exact `MEMENTO_APP_ORIGIN` and `MEMENTO_ADMIN_ORIGIN`, and strong unique `DATABASE_URL` credentials.
- Enable Razorpay live webhook secrets, S3 private object storage, distributed rate limiting (Redis/WAF), and privileged-account MFA (`D03`) prior to general production launch.
