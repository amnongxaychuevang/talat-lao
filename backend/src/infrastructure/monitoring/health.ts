import fs from 'fs/promises';
import path from 'path';
import prisma from '../database/PrismaClient';
import { jobsHealth } from '../jobs/jobRunner';

/** Free space below this share of the disk holding uploads and slips is reported as a problem. */
export const MIN_FREE_DISK_PERCENT = 10;

export interface HealthReport {
  status: 'ok' | 'degraded' | 'down';
  checks: {
    database: boolean;
    jobs: { name: string; ok: boolean }[];
    diskFreePercent: number | null;
  };
}

/**
 * For uptime monitors and the container health check. "down" = the database cannot be reached
 * (HTTP 503); "degraded" = it works but a background job keeps failing or the disk is nearly full
 * (HTTP 200, so the container is not restarted for it — a monitor looking for "status":"ok" still
 * alerts). Public: names and yes/no only, never error texts.
 */
export async function healthReport(): Promise<HealthReport> {
  let database = true;
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = false;
  }

  const jobs = database ? (await jobsHealth().catch(() => [])).map((j) => ({ name: j.name, ok: j.ok })) : [];

  let diskFreePercent: number | null = null;
  try {
    const stats = await fs.statfs(path.resolve(process.env.STORAGE_ROOT || 'storage'));
    diskFreePercent = Math.round((Number(stats.bavail) / Number(stats.blocks)) * 1000) / 10;
  } catch {
    // The folder may not exist yet (nothing uploaded): not a problem.
  }

  const degraded = jobs.some((j) => !j.ok) || (diskFreePercent !== null && diskFreePercent < MIN_FREE_DISK_PERCENT);
  return { status: !database ? 'down' : degraded ? 'degraded' : 'ok', checks: { database, jobs, diskFreePercent } };
}
