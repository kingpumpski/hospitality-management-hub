# Horizon Hospitality

Multi-property hospitality management MVP built with Next.js, TypeScript, Tailwind CSS, and Prisma.

## Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

The dashboard runs without a production database for local development. Add a PostgreSQL `DATABASE_URL` in `.env` to enable Prisma migrations.

## PostgreSQL setup

Copy `.env.example` to `.env` and set `DATABASE_URL` when the production database is available.

```bash
npx prisma generate
npx prisma migrate dev
```
