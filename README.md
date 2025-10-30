# Evaluator Frontend

This Vite app powers the evaluator UI. It can run against the live Express API for editing, or load a static read-only snapshot when you want to publish results.

## Read-only snapshot workflow

1. Generate the static JSON payloads from the backend:
   ```bash
   pnpm --filter backend run snapshot:readonly
   ```
   The script fills `frontend/public/api-data/` with copies of every API response plus one file per span.

2. Build the frontend in snapshot mode (this picks up `.env.readonly` and enables `VITE_EVALUATOR_READONLY=true`):
   ```bash
   pnpm --filter frontend run build -- --mode readonly
   ```

3. Deploy `frontend/dist/` to any static host (Cloudflare Pages, Netlify, S3/CloudFront, etc.). The SPA fetches from `api-data/…` so per-span URLs keep working without server rewrites.

To refresh the published data, rerun the snapshot script before rebuilding.

## Interactive development

Skip the snapshot step when you want to keep editing comparisons and notes locally:

```bash
pnpm --filter backend run dev
pnpm --filter frontend run dev
```

The frontend defaults to `http://localhost:4000/api`; override `VITE_API_BASE_URL` if the backend runs elsewhere.
