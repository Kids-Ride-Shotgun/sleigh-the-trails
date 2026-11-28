# Sleigh the Trails 2026 dashboard

Standalone ops dashboard for the Sleigh the Trails promo across the eight Kids Ride Shotgun Shopify stores. Admin API read-only.

This used to live under `apps/sleigh-dashboard` in `Kids-Ride-Shotgun/shopify-theme`. It is hosted on **GitHub Pages** because Vercel Hobby disabled the previous deployment.

## Live URL

After Pages is enabled, the site is:

`https://<org>.github.io/<repo>/`

If this repository is `Kids-Ride-Shotgun/sleigh-the-trails`:

https://kids-ride-shotgun.github.io/sleigh-the-trails/

## GitHub Actions secrets

Add these repository secrets (Shopify Admin API tokens). Same names as the old Vercel project:

- `SHOPIFY_TOKEN_US`
- `SHOPIFY_TOKEN_EU`
- `SHOPIFY_TOKEN_DE`
- `SHOPIFY_TOKEN_UK`
- `SHOPIFY_TOKEN_FR`
- `SHOPIFY_TOKEN_CA`
- `SHOPIFY_TOKEN_AU`
- `SHOPIFY_TOKEN_NZ`

Without them the site still deploys, but with sample data.

Also set **Settings → Pages → Source** to **GitHub Actions**. The workflow runs every 5 minutes and on each push to `main`.

## Local

```bash
npm ci
# optional: copy tokens into .env.local
npm run snapshot
npm run dev
```
