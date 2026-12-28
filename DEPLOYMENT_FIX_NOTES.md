# InsightIQ Deployment Fix Notes

## Changes applied in this package

1. **PostgreSQL driver compatibility**
   - The project installs `psycopg[binary]` (psycopg v3).
   - The database connection now normalizes common `postgres://`, `postgresql://`, and `postgresql+psycopg2://` URLs to SQLAlchemy's `postgresql+psycopg://` dialect.
   - This prevents SQLAlchemy from trying to import the uninstalled `psycopg2` driver when Render provides a standard PostgreSQL URL.

2. **CORS for the deployed frontend**
   - Added the production Cloudflare Pages origin and a narrowly scoped regex for this project's Cloudflare Pages preview hostnames.
   - Added optional `CORS_ALLOWED_ORIGINS` support for comma-separated extra origins.

3. **Production API URL fallback**
   - The frontend now defaults to localhost only during Vite development.
   - Production builds default to `https://insightiq-1sub.onrender.com` when `VITE_API_BASE_URL` is not configured.

4. **Session resilience during temporary API outages**
   - The frontend no longer deletes a user's saved token when `/auth/me` fails due to a temporary 5xx/502 or network outage.
   - Credentials are cleared only when the API explicitly returns 401 or 403.

## Required Render configuration

Set these values in the Render service environment. Do not commit real secrets to source control.

- `DATABASE_URL`: the Neon PostgreSQL connection string. The application now supports standard `postgresql://` and `postgres://` forms with psycopg v3.
- `JWT_SECRET_KEY`: a long, random, private secret. Rotate it because a bearer token was exposed in a shared debugging message.
- `ACCESS_TOKEN_EXPIRE_MINUTES`: optional; defaults to `30`.
- `CORS_ALLOWED_ORIGINS`: optional comma-separated list of trusted frontend origins. The canonical `https://insightiq-7r1.pages.dev` origin is already included.

## Required Cloudflare Pages configuration

Set the build environment variable:

- `VITE_API_BASE_URL=https://insightiq-1sub.onrender.com`

Then trigger a fresh Pages deployment so the variable is embedded in the new frontend build.

## Validation performed here

- Python source syntax compilation passed (`compileall`).
- The frontend production build could not be completed in this environment because `npm ci` did not finish before the execution timeout.
- Live Render/Neon validation requires the user's private deployment environment and credentials and has not been claimed as completed.

## Important runtime note

A Render response with `502 Bad Gateway` and `x-render-routing: no-deploy` indicates that Render could not route the request to a live deployment at that moment. This is distinct from an application-level 401/404/500 response. Check Render Events and Logs around the exact request timestamp if it recurs.
