# StitchOps Embroidery Manager

StitchOps is a Next.js app for managing embroidery customers, orders, jobs, machines, inventory, payments, production reports, and employee access.

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create a local environment file:

   ```bash
   cp .env.example .env
   ```

3. Set `DATABASE_URL` and `AUTH_SECRET` in `.env`.

4. Sync the database schema and seed the owner account:

   ```bash
   npx prisma db push
   npm run db:seed
   ```

5. Start development:

   ```bash
   npm run dev
   ```

Default seeded owner login:

- Email: `owner@stitchops.local`
- Password: `owner12345`

Change `SEED_OWNER_EMAIL` and `SEED_OWNER_PASSWORD` before seeding a real production database.

## Production Environment Variables

Use `.env.example` as the source list for Vercel environment variables.

Required:

- `DATABASE_URL`: hosted PostgreSQL connection string.
- `AUTH_SECRET`: long random secret used to sign session cookies.
- `SUPABASE_URL`: Supabase project URL, such as `https://PROJECT_REF.supabase.co`.
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service role key, used only by server actions and route handlers.
- `SUPABASE_STORAGE_BUCKET`: storage bucket name. Defaults to `embroidery-files`.

Optional seed-only values:

- `SEED_OWNER_EMAIL`
- `SEED_OWNER_PASSWORD`

Generate a strong `AUTH_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Supabase PostgreSQL

1. Create a Supabase project.

2. In Supabase SQL Editor, create a dedicated Prisma database user or use Supabase's recommended Prisma setup.

3. Open Supabase project dashboard -> Connect.

4. For Vercel/serverless runtime, set `DATABASE_URL` to the Supavisor transaction pooler connection string, usually port `6543`.

   Example shape:

   ```text
   postgresql://postgres.PROJECT_REF:PASSWORD@REGION.pooler.supabase.com:6543/postgres
   ```

5. For first-time schema setup on an empty hosted database, run locally with the hosted `DATABASE_URL`:

   ```bash
   npx prisma db push
   npm run db:seed
   ```

This project currently has no committed Prisma migration history, so `db push` is the documented initial setup path. After production has real data, prefer creating reviewed Prisma migrations for future schema changes before applying them to production.

Helpful references:

- Supabase Prisma guide: https://supabase.com/docs/guides/database/prisma
- Prisma production migration command: https://www.prisma.io/docs/cli/migrate/deploy
- Prisma config reference: https://www.prisma.io/docs/orm/reference/prisma-config-reference

## Deploy To Vercel

1. Push the repository to GitHub, GitLab, or Bitbucket.

2. In Vercel, create a new project from the repository.

3. Use the project root:

   ```text
   embroidery-manager
   ```

   If the repository root is already `embroidery-manager`, leave the root directory setting unchanged.

4. Add environment variables in Vercel Project Settings -> Environment Variables:

   - `DATABASE_URL`
   - `AUTH_SECRET`
   - `SEED_OWNER_EMAIL` and `SEED_OWNER_PASSWORD` only if you will run the seed command against production.

5. Keep the default Vercel commands:

   ```text
   Install Command: npm install
   Build Command: npm run build
   Output Directory: .next
   ```

`postinstall` runs `prisma generate`, which is needed because the generated Prisma client is not committed to git.

6. Deploy.

7. After deployment, verify:

   - `/login` loads.
   - Owner login works.
   - Dashboard, reports, orders, jobs, machines, inventory, and payments load for the correct roles.

Vercel environment variable reference: https://vercel.com/docs/environment-variables

## File Uploads

Job files are stored in a private Supabase Storage bucket:

```text
embroidery-files
```

The app creates the bucket automatically on first upload if it does not exist. The bucket is private. Uploads, previews, downloads, and deletes go through server-side authenticated app routes and actions.

Supabase object keys use this shape:

```text
jobs/<jobId>/<stored-file-name>
```

The database keeps existing `JobFile` relationships. For new Supabase-backed files:

- `storedName` stores the Supabase object key.
- `path` stores the protected app URL, for example `/jobs/<jobId>/files/<fileId>`.

The service role key must stay server-only. Do not expose `SUPABASE_SERVICE_ROLE_KEY` with a `NEXT_PUBLIC_` prefix.

## Deployment Checks

Run these before deploying:

```bash
npm run lint
npm run build
```

For database setup:

```bash
npx prisma db push
npm run db:seed
```

Only run the seed command in production when you intentionally want to create or update the owner seed account.
