import { describe, it, expect } from 'vitest';
import { api, prisma } from './helpers';
import { runExclusive } from '../../src/infrastructure/jobs/jobRunner';
import { isTransientMailError } from '../../src/infrastructure/email/EmailSender';

describe('background jobs', () => {
  it('two runs at once: only one does the work', async () => {
    let calls = 0;
    const slow = () => new Promise<void>((resolve) => { calls += 1; setTimeout(resolve, 300); });
    const results = await Promise.all([runExclusive('test_job', 60_000, slow), runExclusive('test_job', 60_000, slow)]);
    expect(results.sort()).toEqual(['ran', 'skipped']);
    expect(calls).toBe(1);
    const row = await prisma.jobRun.findUniqueOrThrow({ where: { name: 'test_job' } });
    expect(row).toMatchObject({ lastOk: true, lockedUntil: null, runs: 1 });
  });

  it('a failure is recorded and frees the job for the next run', async () => {
    await runExclusive('test_job_fail', 60_000, async () => { throw new Error('SMTP down'); });
    const row = await prisma.jobRun.findUniqueOrThrow({ where: { name: 'test_job_fail' } });
    expect(row).toMatchObject({ lastOk: false, lastError: 'SMTP down', lockedUntil: null });
    expect(await runExclusive('test_job_fail', 60_000, async () => undefined)).toBe('ran');
  });

  it('a lock left by a crashed process runs again once it has expired', async () => {
    await prisma.jobRun.upsert({ where: { name: 'test_job_crash' }, update: { lockedUntil: new Date(Date.now() - 1000) }, create: { name: 'test_job_crash', lockedUntil: new Date(Date.now() - 1000) } });
    expect(await runExclusive('test_job_crash', 60_000, async () => undefined)).toBe('ran');
    await prisma.jobRun.update({ where: { name: 'test_job_crash' }, data: { lockedUntil: new Date(Date.now() + 60_000) } });
    expect(await runExclusive('test_job_crash', 60_000, async () => undefined)).toBe('skipped');
  });
});

describe('health and e-mail retries', () => {
  it('reports the database, jobs and disk without error details', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toMatch(/^(ok|degraded)$/);
    expect(res.body.data.checks.database).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('SMTP down');
  });

  it('tries again only for passing problems', () => {
    expect(isTransientMailError({ code: 'ETIMEDOUT' })).toBe(true);
    expect(isTransientMailError({ responseCode: 421 })).toBe(true);
    expect(isTransientMailError({ responseCode: 550 })).toBe(false);
    expect(isTransientMailError({ code: 'EAUTH', responseCode: 535 })).toBe(false);
  });
});
