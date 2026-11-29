/**
 * Brings the database schema up to date on every container start, through migrations only.
 *
 *   node dist/prisma/migrate-safe.js        (docker-entrypoint.sh)
 *   npm run db:migrate:safe                 (by hand)
 *
 * 1. Empty database → `prisma migrate deploy` builds it from the migrations.
 * 2. Database built before 2026-11-28 with `prisma db push` (no baseline in its migration history):
 *    converted ONCE —
 *      a. `prisma db push` of prisma/legacy-baseline.prisma (the schema the baseline migration makes),
 *         WITHOUT --accept-data-loss: if anything would be dropped it stops here and nothing changes;
 *      b. the old, broken migration history is replaced by "baseline applied";
 *    then continues as 3.
 * 3. `prisma migrate deploy` applies the migrations it has not run yet.
 * Never run `db push` against the live schema.prisma, and never reset.
 */
import { execSync } from 'child_process';
import { PrismaClient } from '@prisma/client';

const BASELINE = '20261128000000_baseline';
const prismaCli = (args: string) => execSync(`npx prisma ${args}`, { stdio: 'inherit', env: process.env });

async function main() {
  const db = new PrismaClient();
  try {
    const [{ name }] = await db.$queryRawUnsafe<{ name: string }[]>('SELECT DATABASE() AS name');
    const tables = await db.$queryRawUnsafe<{ t: string }[]>(
      'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ?', name);
    const names = new Set(tables.map((r) => r.t));
    const appTables = [...names].filter((t) => t !== '_prisma_migrations');

    if (appTables.length === 0) {
      console.log('[migrate] empty database: building it from the migrations');
      await db.$disconnect();
      prismaCli('migrate deploy');
      return;
    }

    let hasBaseline = false;
    if (names.has('_prisma_migrations')) {
      const rows = await db.$queryRawUnsafe<{ n: bigint }[]>(
        'SELECT COUNT(*) AS n FROM `_prisma_migrations` WHERE migration_name = ? AND finished_at IS NOT NULL AND rolled_back_at IS NULL', BASELINE);
      hasBaseline = Number(rows[0]?.n ?? 0) > 0;
    }

    if (!hasBaseline) {
      console.log('[migrate] database was built with db push: converting it to the migration baseline (one time)');
      await db.$disconnect();
      // a. Same shape as the baseline. Refuses (and changes nothing) if it would lose data.
      prismaCli('db push --skip-generate --schema prisma/legacy-baseline.prisma');
      // b. Forget the old history (it could never build a database) and record the baseline as applied.
      const db2 = new PrismaClient();
      if (names.has('_prisma_migrations')) await db2.$executeRawUnsafe('DELETE FROM `_prisma_migrations`');
      await db2.$disconnect();
      prismaCli(`migrate resolve --applied ${BASELINE}`);
    } else {
      await db.$disconnect();
    }

    prismaCli('migrate deploy');
  } finally {
    await db.$disconnect().catch(() => undefined);
  }
}

main().catch((error) => {
  console.error('[migrate] failed:', error?.message ?? error);
  process.exit(1);
});
