import 'dotenv/config';

// The API tests run against their own database: the dev/production database name with "_test"
// added (or TEST_DATABASE_URL). Its name must end in "_test", so a mistake can never empty a real one.
export function testDatabaseUrl() {
  const raw = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!raw) throw new Error('Set DATABASE_URL (or TEST_DATABASE_URL) for the API tests');
  const url = new URL(raw);
  if (!process.env.TEST_DATABASE_URL && !url.pathname.endsWith('_test')) url.pathname = `${url.pathname}_test`;
  if (!url.pathname.endsWith('_test')) throw new Error(`Refusing to test against "${url.pathname.slice(1)}": the test database name must end in _test`);
  return url.toString();
}

/** The same server without a database name (to create the test database). */
export function serverUrl(dbUrl: string) {
  const url = new URL(dbUrl);
  return { url: url.toString(), name: url.pathname.slice(1) };
}
