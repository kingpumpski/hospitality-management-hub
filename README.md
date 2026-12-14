# Horizon Hospitality

Multi-property hospitality management MVP built with Next.js, TypeScript, Tailwind CSS, and Prisma.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

The dashboard runs without a production database for local development. Add a PostgreSQL `DATABASE_URL` in `.env` to enable Prisma migrations.

## Module workspaces

Every registered hospitality module now provides a consistent operational workspace with:

- Search, status and priority filters
- Sorting and record counts
- Create, edit, advance, detail and delete interactions
- Browser-local persistence for development testing
- Links to declared dependency workspaces
- Global workspace search and notification shortcuts

Browser-local records are development fixtures and must be replaced by authenticated, tenant-scoped APIs before production use.

Module create forms now collect page-specific operational details (such as guest/room data, event and safety controls, stock, staffing and supplier details). Service modules can calculate a development total and produce a printable receipt. This local receipt is not a payment processor confirmation or tax invoice; production settlement requires a configured payment provider and server-side posting/audit workflow.

Initial module seed records are deterministic to keep server and browser markup identical during hydration. Existing records and activity feed are saved in browser `localStorage` for local testing.

## PostgreSQL setup

Copy `.env.example` to `.env` and set `DATABASE_URL` when the production database is available.

```bash
npx prisma generate
npx prisma migrate dev
```
