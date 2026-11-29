import prisma from '../database/PrismaClient';

// Background jobs run inside the API process on a timer. Before each run the job takes its row in
// job_runs atomically (lockedUntil), so when two backend containers are up at once (a deploy, or
// more than one instance later) only one of them runs it. The result of the last run is kept for
// /api/health: a job that keeps failing or stopped running shows there.

interface Registered { everyMs: number }
const registry = new Map<string, Registered>();

/** Runs `fn` unless another process is running the same job; `maxMs` frees a lock left by a crash. */
export async function runExclusive(name: string, maxMs: number, fn: () => Promise<unknown>): Promise<'ran' | 'skipped'> {
  await prisma.jobRun.createMany({ data: [{ name }], skipDuplicates: true });
  const now = new Date();
  const claimed = await prisma.jobRun.updateMany({
    where: { name, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
    data: { lockedUntil: new Date(now.getTime() + maxMs), lastStartedAt: now },
  });
  if (!claimed.count) return 'skipped';
  try {
    await fn();
    await prisma.jobRun.update({ where: { name }, data: { lockedUntil: null, lastFinishedAt: new Date(), lastOk: true, lastError: null, runs: { increment: 1 } } });
  } catch (error: any) {
    console.error(`Job ${name} failed:`, error);
    await prisma.jobRun.update({
      where: { name },
      data: { lockedUntil: null, lastFinishedAt: new Date(), lastOk: false, lastError: String(error?.message ?? error).slice(0, 2000), runs: { increment: 1 } },
    }).catch(() => undefined);
  }
  return 'ran';
}

/** First run after `firstDelayMs`, then every `everyMs`. Timers never keep the process alive. */
export function scheduleJob(name: string, everyMs: number, firstDelayMs: number, fn: () => Promise<unknown>) {
  registry.set(name, { everyMs });
  const run = () => runExclusive(name, Math.max(everyMs, 5 * 60_000), fn).catch((err) => console.error(`Job ${name} could not start:`, err));
  setTimeout(run, firstDelayMs).unref();
  setInterval(run, everyMs).unref();
}

export interface JobHealth {
  name: string;
  ok: boolean;
  lastFinishedAt: Date | null;
  lastError: string | null;
}

/**
 * Each scheduled job: healthy when its last run succeeded and it ran within three of its intervals
 * (a job that has not had its first run yet counts as healthy).
 */
export async function jobsHealth(now: Date = new Date()): Promise<JobHealth[]> {
  const rows = await prisma.jobRun.findMany({ where: { name: { in: [...registry.keys()] } } });
  const byName = new Map(rows.map((r) => [r.name, r]));
  return [...registry.entries()].map(([name, { everyMs }]) => {
    const r = byName.get(name);
    const fresh = !r?.lastFinishedAt || now.getTime() - r.lastFinishedAt.getTime() <= everyMs * 3;
    return { name, ok: (r?.lastOk ?? true) && fresh, lastFinishedAt: r?.lastFinishedAt ?? null, lastError: r?.lastOk === false ? r.lastError : null };
  });
}
