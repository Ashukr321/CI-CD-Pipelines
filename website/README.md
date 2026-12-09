# Docs website

Next.js site that renders the repo's markdown notes. It reads them from the folder above (`..`, or `CONTENT_DIR`) at build time, so every page is static.

```bash
npm install
npm run dev          # http://localhost:3000
npm run test:unit    # content tests, run against the real notes
npm run build
```

- Category order and titles: `src/lib/site.ts` (`CATEGORY_ORDER`). New top-level folders show up automatically after these.
- Icons: edit `src/app/icon.svg`, then `node scripts/generate-icons.mjs`.

## Deploy

**Vercel:** import the repo and set **Root Directory** to `website`. Set `NEXT_PUBLIC_APP_URL` to the live URL. Keep "Include files outside the root directory" on, because the notes live outside `website/`.

**Docker** (build context is the repo root):

```bash
cd website
NEXT_PUBLIC_APP_URL=https://docs.example.com docker compose up --build -d
```
